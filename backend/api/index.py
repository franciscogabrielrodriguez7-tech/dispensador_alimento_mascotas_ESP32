"""
Vercel serverless entry point.

Vercel's @vercel/python runtime looks for a module at api/index.py and
serves the ASGI `app` object it finds there.  sys.path is patched so that
`from app.xxx import yyy` resolves relative to the backend/ root.
"""

import os
import sys

# backend/ is the Vercel root directory; api/ is one level below it.
# Insert backend/ into sys.path so all `app.*` imports resolve.
_backend_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _backend_root not in sys.path:
    sys.path.insert(0, _backend_root)

from app.main import app  # noqa: F401 — Vercel discovers `app` at module level
