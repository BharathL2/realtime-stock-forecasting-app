import asyncio
import datetime as dt

from realtime_stock_app.services.data_service import get_historical
from realtime_stock_app.models.model_service import predict


async def main():
    symbol = "AAPL"
    start = (dt.date.today() - dt.timedelta(days=365)).isoformat()
    end = dt.date.today().isoformat()
    df = await get_historical(symbol, start, end)
    print("columns:", df.columns.tolist())
    print("rows:", len(df))
    preds = predict(df, 3)
    print("preds:", [float(x) for x in preds])


if __name__ == "__main__":
    asyncio.run(main())
