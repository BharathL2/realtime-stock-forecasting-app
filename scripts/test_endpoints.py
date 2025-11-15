import asyncio
import httpx

BASE = "http://localhost:8000"

async def main():
    async with httpx.AsyncClient(timeout=60.0) as client:
        r = await client.get(f"{BASE}/api/historical?symbols=AAPL,MSFT&range=1y")
        print("/api/historical 1y status:", r.status_code)
        print("AAPL points:", len(r.json().get('data', {}).get('AAPL', [])))
        r2 = await client.get(f"{BASE}/api/forecast/AAPL?years=5&interval=monthly")
        print("/api/forecast 5y status:", r2.status_code)
        js = r2.json()
        print("forecast points:", len(js.get('forecast', [])))
        print("sample:", js.get('forecast', [])[:3])

if __name__ == "__main__":
    asyncio.run(main())
