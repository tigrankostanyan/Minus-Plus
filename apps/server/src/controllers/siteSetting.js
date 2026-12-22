const catchAsync = require("../utils/catchAsync");
const siteSettingService = require("../services/siteSetting.service");

exports.getSiteSettings = catchAsync(async (req, res) => {
  const { data, fromCache } = await siteSettingService.getSiteSettings();
  res.status(200).json({
    status: "success",
    fromCache,
    time: `${Date.now() - req.time} ms`,
    data,
  });
});

exports.updateSiteSettings = catchAsync(async (req, res) => {
  const data = await siteSettingService.updateSiteSettings(req.body || {}, req.files);
  res.status(200).json({ status: "success", data });
});

exports.deleteSiteLogo = catchAsync(async (req, res) => {
  await siteSettingService.deleteSiteLogo();
  res.status(204).json({ status: "success" });
});

exports.deleteSiteImage = catchAsync(async (req, res) => {
  await siteSettingService.deleteSiteImage(req.params?.nameUsed);
  res.status(204).json({ status: "success" });
});

exports.getNotificationSettings = catchAsync(async (req, res) => {
  const data = await siteSettingService.getNotificationSettings();
  res.status(200).json({ status: "success", data });
});

exports.updateNotificationSettings = catchAsync(async (req, res) => {
  const data = await siteSettingService.updateNotificationSettings(req.body || {});
  res.status(200).json({ status: "success", data });
});

exports.testNotificationChannel = catchAsync(async (req, res) => {
  const { data, message } = await siteSettingService.testNotificationChannel(req.body?.channel);
  res.status(200).json({ status: "success", data, message });
});
