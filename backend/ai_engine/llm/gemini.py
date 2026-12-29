"""Asks Gemini for answers in a fixed format."""

import json
import logging
import random
import time
from collections.abc import Callable
from http.client import HTTPException, HTTPSConnection

from pydantic import BaseModel, ValidationError

logger = logging.getLogger(__name__)

HOST = "generativelanguage.googleapis.com"
TIMEOUT_SECONDS = 120
MAX_ATTEMPTS = 3
MAX_WAIT_SECONDS = 60


class ModelError(Exception):
    """The message is shown to people."""


class _Unavailable(Exception):
    """This model cannot answer now, but another one might."""


class Gemini:
    def __init__(self, api_key: str, before_call: Callable[[], None]):
        """`before_call` runs before every request and raises when nothing may be sent."""
        self._api_key = api_key.strip()
        self._before_call = before_call
        self._unavailable: set[str] = set()
        self.tokens = 0

    def ask[Answer: BaseModel](
        self, models: list[str], instructions: str, text: str, answer: type[Answer]
    ) -> Answer:
        """Uses the first model that can answer. A model that failed is not tried again."""
        for model in models:
            if model in self._unavailable:
                continue
            try:
                return self._ask(model, instructions, text, answer)
            except _Unavailable as error:
                logger.warning("%s is unavailable: %s", model, error)
                self._unavailable.add(model)
        raise ModelError("Gemini is busy or its free limit is used up. Try again later.")

    def _ask[Answer: BaseModel](
        self, model: str, instructions: str, text: str, answer: type[Answer]
    ) -> Answer:
        contents = [{"role": "user", "parts": [{"text": text}]}]
        body = {
            "systemInstruction": {"parts": [{"text": instructions}]},
            "contents": contents,
            "generationConfig": {
                "responseMimeType": "application/json",
                "responseJsonSchema": answer.model_json_schema(),
            },
        }
        reply = self._request(model, body)
        try:
            return answer.model_validate_json(reply)
        except ValidationError as error:
            problem = str(error)[:2000]
        # One chance to repair the format.
        contents += [
            {"role": "model", "parts": [{"text": reply or "{}"}]},
            {"role": "user", "parts": [{"text": f"This answer is not valid. Fix it:\n{problem}"}]},
        ]
        try:
            return answer.model_validate_json(self._request(model, body))
        except ValidationError as error:
            raise _Unavailable("answers have the wrong format") from error

    def _request(self, model: str, body: dict) -> str:
        for attempt in range(MAX_ATTEMPTS):
            self._before_call()
            status, data = self._send(model, body)
            if status == 200:
                self.tokens += data.get("usageMetadata", {}).get("totalTokenCount", 0)
                return _text_of(data)
            error = data.get("error", {})
            if status in {401, 403} or "API_KEY_INVALID" in json.dumps(error):
                raise ModelError("Google refused the Gemini key. Check GEMINI_API_KEY in .env.")
            if status != 429 and status < 500:
                raise _Unavailable(f"status {status} {error.get('status', '')}")
            wait = _asked_wait(error) or 2 ** (attempt + 1) + random.random()  # noqa: S311
            if attempt == MAX_ATTEMPTS - 1 or wait > MAX_WAIT_SECONDS:
                break
            time.sleep(wait)
        raise _Unavailable(f"status {status}")

    def _send(self, model: str, body: dict) -> tuple[int, dict]:
        connection = HTTPSConnection(HOST, timeout=TIMEOUT_SECONDS)
        headers = {"Content-Type": "application/json", "x-goog-api-key": self._api_key}
        try:
            target = f"/v1beta/models/{model}:generateContent"
            connection.request("POST", target, json.dumps(body).encode(), headers)
            response = connection.getresponse()
            return response.status, json.loads(response.read())
        except (OSError, HTTPException, ValueError) as error:
            raise _Unavailable(type(error).__name__) from error
        finally:
            connection.close()


def _text_of(data: dict) -> str:
    candidates = data.get("candidates") or [{}]
    parts = candidates[0].get("content", {}).get("parts", [])
    return "".join(part.get("text", "") for part in parts if not part.get("thought"))


def _asked_wait(error: dict) -> float:
    """Google often says how long to wait, for example "31.5s"."""
    for detail in error.get("details", []):
        try:
            return float(detail.get("retryDelay", "").removesuffix("s"))
        except ValueError:
            continue
    return 0
