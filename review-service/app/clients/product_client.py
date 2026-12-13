
# app/clients/product_client.py
# Klien HTTP untuk berbicara dengan product-service.

import os
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

from app.exceptions import ProductServiceUnavailableError


# Batas waktu menunggu jawaban
TIMEOUT_SECONDS = 3

# Jumlah maksimal percobaan ulang
MAX_RETRIES = 3


# Konfigurasi Retry
retry_strategy = Retry(
    total=MAX_RETRIES,
    connect=MAX_RETRIES,
    read=MAX_RETRIES,
    backoff_factor=0.2,
    status_forcelist=[500, 502, 503, 504],
    allowed_methods=["GET"],
    raise_on_status=False
)


# Membuat HTTP Session dengan Retry
http_session = requests.Session()

http_session.mount(
    "http://",
    HTTPAdapter(max_retries=retry_strategy)
)

http_session.mount(
    "https://",
    HTTPAdapter(max_retries=retry_strategy)
)


# Memeriksa apakah produk tersedia di Product Service
def product_exists(product_id):
    # Alamat Product Service
    base_url = os.getenv(
        "PRODUCT_SERVICE_URL",
        "http://localhost:3000"
    )

    try:
        response = http_session.get(
            f"{base_url}/products/{product_id}",
            timeout=TIMEOUT_SECONDS
        )

    except requests.RequestException as error:
        raise ProductServiceUnavailableError(
            "Product service tidak dapat dihubungi"
        ) from error

    if response.status_code == 404:
        return False

    if not response.ok:
        raise ProductServiceUnavailableError(
            f"Product service membalas error {response.status_code}"
        )

    return True
