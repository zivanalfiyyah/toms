<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class HelpTicket extends Model
{
    protected $fillable = ['user_id', 'name', 'email', 'category', 'subject', 'message', 'attachment_path', 'attachment_name', 'status', 'admin_note'];

    protected $hidden = ['attachment_path'];

    protected $appends = ['has_attachment', 'code'];

    /** Nomor laporan yang tampil ke pelapor & admin, mis. LB-0012. */
    public function getCodeAttribute(): string
    {
        return 'LB-'.str_pad((string) $this->id, 4, '0', STR_PAD_LEFT);
    }

    public function getHasAttachmentAttribute(): bool
    {
        return ! empty($this->attachment_path);
    }
}
