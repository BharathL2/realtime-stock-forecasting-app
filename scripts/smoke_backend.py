import asyncio
import httpx
import os

BASE = os.getenv('BASE_URL', 'http://localhost:8050')

async def main():
    async with httpx.AsyncClient(timeout=60.0) as client:
        r = await client.get(f"{BASE}/")
        print("GET /:", r.status_code)
        r2 = await client.post(f"{BASE}/api/predict", json={"symbol":"AAPL","horizon":3})
        print("POST /api/predict:", r2.status_code, r2.text[:120])
        r3 = await client.get(f"{BASE}/api/historical?symbols=AAPL,MSFT&range=1y")
        print("GET /api/historical:", r3.status_code, len(r3.text))
        r4 = await client.get(f"{BASE}/api/forecast/AAPL?years=5&interval=monthly")
        print("GET /api/forecast:", r4.status_code, len(r4.text))

if __name__ == '__main__':
    asyncio.run(main())
