<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Old: Echs_debtor_model::get_cghs_portal_details()
 * Table: cghs_portal
 */
class CghsPortal extends Model
{
    protected $table = 'cghs_portal';

    // Timestamps off (old CI table mein created_at/updated_at nahi the)
    public $timestamps = false;

    protected $guarded = [];
}