<?php

use Illuminate\Support\Facades\Route;

// All routes will be handled by the Vue.js frontend application
Route::get('/{any?}', function () {
    return view('app');
})->where('any', '.*');