# 眼跳实验室 H5 版

这是方案 A 的网页版本。参与者使用微信扫描网页二维码，在 iPhone 微信内的网页环境中打开。网页使用浏览器摄像头和 MediaPipe Face Landmarker，绕过微信小程序的 wx.createInferenceSession。MediaPipe 通过官方 Vision ESM bundle 加载。

## 部署

将整个 GazeLab-H5 文件夹部署到支持 HTTPS 的静态网站服务。可使用 GitHub Pages、Cloudflare Pages、腾讯云静态网站或学校服务器。部署后用完整的 https:// 地址生成二维码，再让参与者使用微信扫码。

摄像头权限要求安全上下文。file://、普通 http:// 和部分内置预览地址无法打开前摄。MediaPipe WASM 和官方模型来自 jsDelivr 与 Google Storage，首次打开需要网络。

## Supabase 自动上传

测试完成后，结果页会自动向 Supabase `gaze_sessions` 表提交一条记录。摄像头画面不会上传。先在 Supabase SQL Editor 执行 `supabase-schema.sql`，再将 Project Settings > API 中的 Project URL 和 publishable anon key 填入 `supabase-config.js`。不要填写 `service_role` key。未配置时页面仍可正常测试，并保留 CSV 和 JSON 下载。

## 使用

填写受试者信息，允许前置摄像头，横放手机，跟随绿色圆点完成校准，然后完成练习和两组正式试次。结果页支持下载 CSV 和 JSON。

## 参数

反眼跳使用中央注视 1000–1500 ms、反应窗 900 ms、试次间隔 800–1200 ms。记忆导向眼跳使用中央注视 800–1000 ms、线索 180 ms、延迟 1000 ms、反应窗 1000 ms、反馈 600 ms、试次间隔 1000–1500 ms。两项任务均为 8 次练习和两组 24 次正式试次。

## 新增输出

每个试次会保存瞳孔大小代理值。该值由 MediaPipe 虹膜轮廓直径除以相应眼睛的眼角间距得到，记录为 `pupil_size_proxy`。它会输出试次中位数、标准差、基线中位数和逐帧轨迹。这个值是相对比例，不能解释为毫米，也不能替代红外瞳孔计或光学测量。

校准完成后会保存六个校准点的有效帧数、归一化水平眼位、中位数、有符号误差和绝对误差，并汇总平均绝对误差 `error_mae`、均方根误差 `error_rmse` 和最大绝对误差 `error_max`。这些误差单位是校准后的归一化水平坐标，主要用于质量控制。

该版本适合行为预实验。普通 iPhone 前摄仍受光线、距离和头部姿态影响，不适合替代红外眼动仪测量精确潜伏期、峰值速度、落点误差或真实瞳孔直径。

