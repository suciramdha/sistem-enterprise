<?php

namespace App\Exceptions;

use RuntimeException;
use Throwable;

class ProductServiceUnavailableException extends RuntimeException
{
    public function __construct(?Throwable $previous = null)
    {
        parent::__construct(
            'Product Service tidak dapat dihubungi',
            0,
            $previous
        );
    }
}
