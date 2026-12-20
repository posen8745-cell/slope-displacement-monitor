# 雨量觸發式順向坡位移監測：基礎 Python 模擬
# AI 協助整理，作為程式實作練習；非實際坡地警報系統。
# 不使用 import、def 或亂數。

# 四種情境：(有雨, 有位移異常)
for has_rain, has_event in [(1, 1), (0, 1), (1, 0), (0, 0)]:
    print("豪雨：", has_rain, "位移異常：", has_event)

    for mode in ("fixed", "smart"):
        rain = 0
        displacement = 0
        last_sample = 0
        samples = 0
        first_alert = -1

        # 1. 逐分鐘模擬 24 小時
        for minute in range(1, 1441):

            # 2. 第 4 至第 12 小時降雨，每 10 分鐘累加 5 mm
            if has_rain == 1 and 240 < minute <= 720 and minute % 10 == 0:
                rain += 5

            # 3. 獨立模擬位移事件：第 678 分鐘增加 6 mm
            if has_event == 1 and minute == 678:
                displacement += 6

            # 4. 決定量測間隔
            interval = 60
            if mode == "smart":
                if first_alert != -1 or rain >= 200:
                    interval = 1
                elif rain >= 150:
                    interval = 5
                elif rain >= 80:
                    interval = 10

            # 5. 到達量測時間時，才檢查位移
            if minute - last_sample >= interval:
                last_sample = minute
                samples += 1

                if displacement >= 5 and first_alert == -1:
                    first_alert = minute

        # 6. 比較取樣次數與偵測延遲
        delay = -1
        if first_alert != -1:
            delay = first_alert - 678

        print(mode, "累積雨量：", rain, "mm")
        print("取樣次數：", samples, "偵測延遲：", delay, "分鐘")
    print()
