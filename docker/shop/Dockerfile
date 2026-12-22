# syntax=docker/dockerfile:1

# The shop under test, built from its open-source code (MIT, Qxf2 Services):
# https://github.com/qxf2/weather-shopper
# Running it locally removes the dependency on the public site being up. Only the payment form
# still comes from the internet (checkout.stripe.com).

FROM python:3.12-slim

# Pinned, so the shop only changes when this file does.
ARG SHOP_COMMIT=12e54f8511363a76e5490c098bce9cb6edf48a8a
RUN pip install --no-cache-dir "flask==3.1.*"

ADD https://github.com/qxf2/weather-shopper.git#${SHOP_COMMIT} /app
WORKDIR /app

USER nobody
EXPOSE 6464

# Docker Compose and GitHub Actions wait for "healthy" before the tests start.
HEALTHCHECK --interval=2s --timeout=2s --retries=15 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:6464/')"

CMD ["python", "weather_shopper.py"]
