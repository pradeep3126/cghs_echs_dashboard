<?php

namespace App\Http\Controllers;

use App\Models\CghsPortal;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class EchsDebtorController extends Controller
{
    /**
     * GET /api/me — current user info
     */
    public function me(Request $request)
    {
        return response()->json($request->user());
    }

    /**
     * POST /api/logout
     */
    public function logout(Request $request)
    {
        $request->user()?->currentAccessToken()?->delete();
        return response()->json(['message' => 'Logged out']);
    }

    /**
     * GET /api/cghs-portal
     * Old: Echs_debtor::cghs_portal_details()
     */
    public function cghsPortalDetails()
    {
        $rows = CghsPortal::where('status', 1)
            ->orderByDesc('id')
            ->get();

        return response()->json($rows);
    }

    /**
     * POST /api/echs-data
     * Proxy to external Sarvodaya API.
     */
    public function echsData(Request $request)
    {
        $validated = $request->validate([
            'year'      => 'nullable|string',
            'from_date' => 'nullable|date',
            'to_date'   => 'nullable|date',
            'place'     => 'nullable|string',
        ]);

        $url = env('ECHS_API_URL', 'https://app.sarvodayahospital.com/permission/echs_portal_data');

        try {
            $response = Http::asForm()
                ->timeout(60)
                ->post($url, [
                    'year'      => $validated['year']      ?? '',
                    'from_date' => $validated['from_date'] ?? '',
                    'to_date'   => $validated['to_date']   ?? '',
                    'place'     => $validated['place']     ?? '',
                ]);

            return response()->json($response->json(), $response->status());
        } catch (\Throwable $e) {
            return response()->json([
                'error'   => 'Upstream ECHS API failed',
                'message' => $e->getMessage(),
            ], 502);
        }
    }

    /**
     * CGHS dashboard data proxy.
     * Forwards POST to the CI cghs_portal_data endpoint.
     */
    public function cghsData(Request $request)
    {
        $url = env('CGHS_API_URL', 'https://app.sarvodayahospital.com/echs_debtor/cghs_portal_data');

        try {
            $response = Http::asForm()
                ->timeout(60)
                ->post($url, [
                    'year'      => $request->input('year', ''),
                    'from_date' => $request->input('from_date', ''),
                    'to_date'   => $request->input('to_date', ''),
                    'place'     => $request->input('place', ''),
                ]);

            if (!$response->successful()) {
                return response()->json(['error' => 'Upstream returned ' . $response->status()], 502);
            }

            return response()->json($response->json());
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 500);
        }
    }
}
