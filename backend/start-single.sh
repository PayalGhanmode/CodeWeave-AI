#!/bin/sh
# Runs the API and the worker in one container, for hosts that offer only one free service.
set -e
python manage.py migrate --noinput

while true; do
  celery -A config worker --loglevel info --pool solo --beat --schedule /tmp/celerybeat-schedule || true
  echo "The worker stopped. Starting it again in 5 seconds."
  sleep 5
done &

exec uvicorn config.asgi:application --host 0.0.0.0 --port "${PORT:-8000}"
