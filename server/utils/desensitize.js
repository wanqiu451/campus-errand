'use strict';

// 游客访问时使用的脱敏工具：姓名、手机号、门牌号、取件码以及文本中的敏感信息。

const PHONE_PATTERN = /1[3-9]\d{9}/g;
const CODE_PATTERN = /(取件码[：:\s]*)([A-Za-z0-9][A-Za-z0-9-]{2,})/g;
const ROOM_PATTERN = /((?:宿舍楼|教学楼|实验楼|办公楼|公寓|图书馆|食堂|楼|栋)\s*)([A-Za-z]?\d{2,5})(?=室|房|号|$)/g;

function maskName(name) {
  const chars = Array.from(String(name || '').trim());
  if (!chars.length) return '';
  return chars[0] + '*'.repeat(chars.length - 1);
}

function maskPhone(phone) {
  const text = String(phone || '').trim();
  if (!text) return '';
  if (/^\d{11}$/.test(text)) return `${text.slice(0, 3)}****${text.slice(7)}`;
  if (text.length === 1) return '*';
  return text[0] + '*'.repeat(text.length - 1);
}

function maskLocation(location) {
  const text = String(location || '');
  if (!text) return '';
  return text.replace(ROOM_PATTERN, '$1***');
}

function maskSensitiveText(text) {
  const source = String(text || '');
  if (!source) return '';
  return source
    .replace(PHONE_PATTERN, (phone) => maskPhone(phone))
    .replace(CODE_PATTERN, (match, prefix) => `${prefix}****`);
}

// 将任务对象转换为游客视图。所有敏感字段都在返回给前端之前处理。
function maskTaskForGuest(task) {
  if (!task) return task;
  const masked = { ...task };
  if ('publisher_real_name' in masked) masked.publisher_real_name = maskName(masked.publisher_real_name);
  if ('contact_name' in masked) masked.contact_name = maskName(masked.contact_name);
  if ('pickup_location' in masked) masked.pickup_location = maskLocation(masked.pickup_location);
  if ('delivery_location' in masked) masked.delivery_location = maskLocation(masked.delivery_location);
  if ('title' in masked) masked.title = maskSensitiveText(masked.title);
  if ('description' in masked) masked.description = maskSensitiveText(masked.description);
  if ('cover_image' in masked) {
    masked.images_hidden = Boolean(masked.cover_image);
    masked.cover_image = null;
  }
  masked.pickup_code = null;
  masked.contact_phone = null;
  return masked;
}

function maskOrderForGuest(order) {
  if (!order) return order;
  const masked = { ...order };
  if ('runner_real_name' in masked) masked.runner_real_name = maskName(masked.runner_real_name);
  if ('runner_remark' in masked) masked.runner_remark = maskSensitiveText(masked.runner_remark);
  if ('cancel_reason' in masked) masked.cancel_reason = maskSensitiveText(masked.cancel_reason);
  return masked;
}

module.exports = {
  maskName,
  maskPhone,
  maskLocation,
  maskSensitiveText,
  maskTaskForGuest,
  maskOrderForGuest
};
