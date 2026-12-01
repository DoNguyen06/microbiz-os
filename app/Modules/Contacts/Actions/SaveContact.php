<?php

namespace App\Modules\Contacts\Actions;

use App\Modules\Audit\AuditLog;
use App\Modules\Contacts\Models\Contact;
use Illuminate\Support\Facades\DB;

/** Create or update a client/supplier in the current workspace. */
final class SaveContact
{
    /**
     * @param  array{kind: string, name: string, email?: string|null, phone?: string|null, notes?: string|null, archived?: bool}  $data
     */
    public function handle(array $data, ?Contact $contact = null): Contact
    {
        return DB::transaction(function () use ($data, $contact) {
            $contact ??= new Contact;
            $before = $contact->exists ? $contact->only(['kind', 'name', 'email', 'phone', 'archived_at']) : null;

            $contact->fill([
                'kind' => $data['kind'],
                'name' => trim($data['name']),
                'email' => ($data['email'] ?? null) ?: null,
                'phone' => ($data['phone'] ?? null) ?: null,
                'notes' => ($data['notes'] ?? null) ?: null,
            ]);
            if (array_key_exists('archived', $data)) {
                $contact->archived_at = $data['archived'] ? ($contact->archived_at ?? now()) : null;
            }
            $contact->save();

            AuditLog::record($before ? 'updated' : 'created', $contact, $before, $contact->only(['kind', 'name', 'email', 'phone', 'archived_at']));

            return $contact;
        });
    }
}
