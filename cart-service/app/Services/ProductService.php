<?php

namespace App\Services;

use App\Exceptions\ProductNotFoundException;
use App\Exceptions\ProductServiceUnavailableException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class ProductService
{
    public function getProduct(int $productId): array
    {
        $url = rtrim(config('services.product.url'), '/');

        try {
            // RETRY: mencoba kembali maksimal 3 kali
            // TIMEOUT: setiap percobaan maksimal 5 detik
            $response = Http::retry(3, 200, throw: false)
                ->timeout(5)
                ->get("{$url}/products/{$productId}");

            if ($response->status() === 404) {
                throw new ProductNotFoundException($productId);
            }

            if (!$response->successful()) {
                Log::error('Product Service HTTP error', [
                    'url' => "{$url}/products/{$productId}",
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);

                throw new ProductServiceUnavailableException();
            }

            $product = $response->json();

            if (isset($product['data'])) {
                $product = $product['data'];
            }

            if (!is_array($product) || !isset($product['id'])) {
                Log::error('Product Service response tidak valid', [
                    'body' => $response->body(),
                ]);

                throw new ProductServiceUnavailableException();
            }

            return $product;

        } catch (ProductNotFoundException | ProductServiceUnavailableException $e) {
            throw $e;

        } catch (Throwable $e) {
            Log::error('Gagal menghubungi Product Service', [
                'product_id' => $productId,
                'url' => $url,
                'error' => $e->getMessage(),
            ]);

            throw new ProductServiceUnavailableException($e);
        }
    }
}
