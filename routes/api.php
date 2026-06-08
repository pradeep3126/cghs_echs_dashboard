<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\EchsDebtorController;
use App\Http\Controllers\AuthController;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me',          [EchsDebtorController::class, 'me']);
    Route::post('/logout',     [EchsDebtorController::class, 'logout']);
    Route::get('/cghs-portal', [EchsDebtorController::class, 'cghsPortalDetails']);
    Route::post('/echs-data',  [EchsDebtorController::class, 'echsData']);
    Route::post('/cghs-data', [EchsDebtorController::class, 'cghsData']);
});
