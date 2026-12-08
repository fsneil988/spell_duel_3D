# 裂隙術士

第三人稱 3D 手勢施法競技場。建議使用桌面版 Chrome 或 Edge。

## 啟動

```sh
npm ci
npm start
```

在同一台電腦開啟 **http://localhost:3000**。從其他裝置開啟時，請用 HTTPS 網址，攝影機權限需要安全來源。首次安裝需要網路，安裝後 Three.js、Pyodide、MediaPipe WASM 和手部追蹤模型均由本機遊戲伺服器提供。開啟網頁後，Python 遊戲核心透過 Pyodide 在瀏覽器內執行。攝影機影像也留在瀏覽器。

## 操作

1. 從主畫面開啟「技能裝備」，查看各類技能的手勢與傷害。最多同時裝備六個。裝備順序對應數字鍵 1～6，設定會保存在目前瀏覽器。
2. 點「開啟攝影機練習」，允許瀏覽器使用攝影機。在追蹤區確認手勢與下一步。
3. 進入競技場後用 WASD 移動、滑鼠轉視角、空白鍵跳躍與二段跳、Shift 閃避、P 暫停。讓手掌完整入鏡，短暫停住每個手勢。也可以用數字鍵施放對應欄位的技能。滑鼠未鎖定時，移動游標即可在遊戲畫面內轉向。點一下遊戲畫面可重新請求鎖定。

每多一段手勢就會增加法術傷害與特效層數，捏合另有額外加成。投射物會輔助鎖定準星附近的守衛，落點型技能會打向瞄準的敵人或地面。擊敗當前關卡的所有守衛即可過關。

## 遊戲核心

- `python/enemies.py` 和 `python/encounters.py` 管理敵人決策、攻擊、投射物判定與關卡敵人配置。
- `python/physics.py` 處理角色移動、二段跳、閃避、傳送與障礙物碰撞。
- `python/game_state.py` 管理對局狀態、生命、護盾、冷卻、施法佇列、訓練木樁統計及裝備規則。
- 瀏覽器端 JavaScript 負責 Three.js 繪圖、特效、UI、輸入以及手勢辨識。既有法術的個別行為仍由 JavaScript 執行。

## 驗證

```sh
npm test
PYTHONPATH=python python3 -m unittest discover -s test -p "test_*.py"
```

## 素材來源

火球、烈焰環與隕星使用 Kenney Particle Pack 的 `flame_04.png`，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。[Kenney 官方素材頁](https://kenney.nl/assets/particle-pack)
