<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\HelpTicket;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

class HelpTicketController extends Controller
{
    /** Publik (ber-throttle): laporan kendala dari Pusat Bantuan. */
    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'category' => 'nullable|string|max:100',
            'subject' => 'required|string|max:255',
            'message' => 'required|string|max:5000',
            'attachment' => 'nullable|file|max:5120|mimes:jpg,jpeg,png,gif,webp,pdf,doc,docx,xls,xlsx,txt',
        ], [
            'attachment.max' => 'Ukuran lampiran maksimal 5 MB.',
            'attachment.mimes' => 'Lampiran harus berupa gambar, PDF, Word, Excel, atau teks.',
        ]);

        if ($request->hasFile('attachment')) {
            $file = $request->file('attachment');
            $data['attachment_path'] = $file->store('help-tickets');
            $data['attachment_name'] = mb_substr($file->getClientOriginalName(), 0, 200);
        }
        unset($data['attachment']);

        $data['user_id'] = $request->user('sanctum')?->id;

        $ticket = HelpTicket::create($data);

        return response()->json([
            'message' => 'Laporan Anda sudah kami terima.',
            'ticket' => $ticket->code,
        ], 201);
    }

    public function index(Request $request)
    {
        $query = HelpTicket::query()->latest('id');
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        return response()->json($query->get());
    }

    public function update(Request $request, HelpTicket $ticket)
    {
        $data = $request->validate([
            'status' => 'required|in:baru,diproses,selesai',
            'admin_note' => 'nullable|string|max:2000',
        ]);
        if (array_key_exists('admin_note', $data)) {
            $data['admin_note'] = trim((string) $data['admin_note']) ?: null;
        }

        $ticket->fill($data);
        // Pelapor dikabari lewat email bila ada catatan dan status/catatannya berubah.
        $notify = $ticket->admin_note && $ticket->isDirty(['status', 'admin_note']);
        $ticket->save();

        $notified = $notify && $this->notifyReporter($ticket);

        return response()->json([...$ticket->toArray(), 'notified' => $notified]);
    }

    private function notifyReporter(HelpTicket $ticket): bool
    {
        $status = ['baru' => 'Baru', 'diproses' => 'Diproses', 'selesai' => 'Selesai'][$ticket->status] ?? $ticket->status;
        $e = fn ($v) => e((string) $v);
        $html = '<p>Halo '.$e($ticket->name).',</p>'
            .'<p>Laporan <b>'.$e($ticket->code).'</b>'.($ticket->category ? ' ('.$e($ticket->category).')' : '')
            .' kini berstatus <b>'.$e($status).'</b>.</p>'
            .'<p><b>Catatan dari tim support:</b><br>'.nl2br($e($ticket->admin_note)).'</p>'
            .'<p style="color:#667085">Laporan Anda: '.nl2br($e(mb_strimwidth($ticket->message, 0, 500, '…'))).'</p>'
            .'<p>Salam,<br>Tim Support TOMS</p>';

        try {
            Mail::html($html, fn ($m) => $m->to($ticket->email, $ticket->name)
                ->subject('['.$ticket->code.'] Pembaruan laporan bantuan TOMS'));

            return true;
        } catch (\Throwable $ex) {
            report($ex);

            return false;
        }
    }

    public function destroy(HelpTicket $ticket)
    {
        $this->destroyAttachmentFile($ticket);
        $ticket->delete();

        return response()->json(['message' => 'Laporan dihapus']);
    }

    /** Unduh lampiran (khusus admin). */
    public function attachment(HelpTicket $ticket)
    {
        abort_unless($ticket->attachment_path && \Storage::exists($ticket->attachment_path), 404);

        return \Storage::download($ticket->attachment_path, $ticket->attachment_name ?: 'lampiran');
    }

    public function destroyAttachmentFile(HelpTicket $ticket): void
    {
        if ($ticket->attachment_path) {
            \Storage::delete($ticket->attachment_path);
        }
    }
}
