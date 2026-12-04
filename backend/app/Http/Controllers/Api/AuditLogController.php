<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class AuditLogController extends Controller
{
    public function index(Request $request)
    {
        return response()->json($this->filtered($request)->paginate(min((int) $request->query('per_page', 25), 100)));
    }

    /** Ekspor CSV dengan filter yang sama seperti daftar (maks. 10.000 baris). */
    public function export(Request $request)
    {
        $rows = $this->filtered($request)->limit(10000)->cursor();

        return self::csv('log-audit-'.now()->format('Ymd-His').'.csv',
            ['Waktu', 'Pengguna', 'Email', 'Aktivitas', 'Keterangan', 'IP'],
            $rows,
            fn (AuditLog $r) => [
                $r->created_at?->timezone(config('portal.timezone', 'Asia/Jakarta'))->format('Y-m-d H:i:s'),
                $r->user_name, $r->user_email, $r->action, $r->description, $r->ip,
            ]);
    }

    private function filtered(Request $request): Builder
    {
        $q = AuditLog::query()->orderByDesc('id');

        if ($s = trim((string) $request->query('q'))) {
            $q->where(fn ($w) => $w->where('description', 'like', "%$s%")
                ->orWhere('user_name', 'like', "%$s%")
                ->orWhere('user_email', 'like', "%$s%")
                ->orWhere('subject_label', 'like', "%$s%"));
        }
        if ($g = $request->query('group')) {
            $q->where('action', 'like', $g.'.%');
        }
        if ($a = $request->query('action')) {
            $q->where('action', $a);
        }
        if ($u = $request->query('user_id')) {
            $q->where('user_id', $u);
        }

        return self::dateRange($q, $request);
    }

    /**
     * Filter ?from= & ?to=. Menerima tanggal (YYYY-MM-DD, dianggap UTC sehari penuh)
     * atau waktu ISO 8601 (mis. awal/akhir hari di zona waktu pengguna).
     */
    public static function dateRange(Builder $q, Request $request): Builder
    {
        $parse = function (string $v, bool $end) {
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $v)) {
                return $v.($end ? ' 23:59:59' : ' 00:00:00');
            }
            try {
                return Carbon::parse($v)->utc()->format('Y-m-d H:i:s');
            } catch (\Throwable) {
                return null;
            }
        };
        if (($f = $request->query('from')) && ($v = $parse($f, false))) {
            $q->where('created_at', '>=', $v);
        }
        if (($t = $request->query('to')) && ($v = $parse($t, true))) {
            $q->where('created_at', '<=', $v);
        }

        return $q;
    }

    /** Respons CSV (UTF-8 dengan BOM supaya terbaca benar di Excel). */
    public static function csv(string $filename, array $header, iterable $rows, callable $map)
    {
        return response()->streamDownload(function () use ($header, $rows, $map) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, $header);
            foreach ($rows as $r) {
                fputcsv($out, $map($r));
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
