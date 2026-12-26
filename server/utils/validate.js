'use strict';

const PHONE_RE = /^1[3-9]\d{9}$/;
const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;
const MAX_TASK_IMAGES = 6;

function text(value, max) {
  if (typeof value !== 'string') return '';
  const s = value.trim();
  return s.length > max ? '' : s;
}

function toInt(value) {
  const n = Number(value);
  return Number.isInteger(n) ? n : NaN;
}

function validateRegister(body = {}) {
  const username = text(body.username, 20);
  const password = typeof body.password === 'string' ? body.password : '';
  const real_name = text(body.real_name, 20);
  const phone = text(body.phone, 20);
  const rawStudentNo = typeof body.student_no === 'string' ? body.student_no.trim() : '';
  const studentNo = text(body.student_no, 30);

  if (!username) return { error: '请输入用户名' };
  if (!USERNAME_RE.test(username)) return { error: '用户名须为3-20位字母、数字或下划线' };
  if (password.length < 6 || password.length > 30) return { error: '密码长度须为6-30位' };
  if (!real_name) return { error: '请输入真实姓名' };
  if (!PHONE_RE.test(phone)) return { error: '请输入正确的11位手机号' };
  if (!rawStudentNo) return { error: '请输入学号' };
  if (!studentNo) return { error: '学号长度不能超过30位' };

  return { value: { username, password, real_name, phone, student_no: studentNo } };
}

function validateLogin(body = {}) {
  const accountSource = body.account !== undefined ? body.account : (body.username !== undefined ? body.username : body.phone);
  const account = text(accountSource, 30);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!account || !password) return { error: '请输入手机号或用户名和密码' };
  return { value: { account, password } };
}

function validateProfile(body = {}) {
  const real_name = text(body.real_name, 20);
  const phone = text(body.phone, 20);
  const studentNo = text(body.student_no, 30);
  if (!real_name) return { error: '请输入真实姓名' };
  if (!PHONE_RE.test(phone)) return { error: '请输入正确的11位手机号' };
  return { value: { real_name, phone, student_no: studentNo || null } };
}

function validateTask(body = {}) {
  const typeId = toInt(body.type_id);
  const title = text(body.title, 60);
  const description = text(body.description, 500);
  const pickupLocation = text(body.pickup_location, 100);
  const pickupCode = text(body.pickup_code, 100);
  const deliveryLocation = text(body.delivery_location, 100);
  const contactName = text(body.contact_name, 20);
  const contactPhone = text(body.contact_phone, 20);
  const reward = Number(body.reward);
  const deadline = typeof body.deadline === 'string' ? body.deadline.trim() : '';

  if (!Number.isInteger(typeId) || typeId <= 0) return { error: '请选择任务类型' };
  if (title.length < 2) return { error: '标题长度须为2-60个字符' };
  if (description.length < 5) return { error: '任务描述长度须为5-500个字符' };
  if (!pickupLocation) return { error: '请填写取件或购买地点' };
  if (body.pickup_code && !pickupCode) return { error: '取件码长度不能超过100位' };
  if (!deliveryLocation) return { error: '请填写送达地点' };
  if (!contactName) return { error: '请填写联系人' };
  if (!PHONE_RE.test(contactPhone)) return { error: '请输入正确的联系人手机号' };
  if (!Number.isFinite(reward) || reward < 0 || reward > 1000) return { error: '酬金须为0-1000之间的数字' };
  if (!deadline || Number.isNaN(Date.parse(deadline))) return { error: '请选择有效的截止时间' };
  if (Date.parse(deadline) <= Date.now()) return { error: '截止时间须晚于当前时间' };

  let images = [];
  if (body.images !== undefined) {
    if (!Array.isArray(body.images)) return { error: '图片参数格式不正确' };
    if (body.images.length > MAX_TASK_IMAGES) return { error: `最多上传${MAX_TASK_IMAGES}张图片` };
    for (const item of body.images) {
      if (typeof item !== 'string' || !item.trim() || item.length > 255) {
        return { error: '图片地址格式不正确' };
      }
      images.push(item.trim());
    }
  }

  return {
    value: {
      type_id: typeId,
      title,
      description,
      pickup_location: pickupLocation,
      pickup_code: pickupCode || null,
      delivery_location: deliveryLocation,
      contact_name: contactName,
      contact_phone: contactPhone,
      reward: Math.round(reward * 100) / 100,
      deadline,
      images
    }
  };
}

function validateCancel(body = {}) {
  const reason = text(body.reason, 200);
  if (body.reason && !reason) return { error: '取消原因长度不能超过200位' };
  return { value: { reason: reason || null } };
}

function validateReview(body = {}) {
  const rating = toInt(body.rating);
  const content = text(body.content, 300);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: '评分须为1-5分' };
  if (body.content && !content) return { error: '评价内容长度不能超过300位' };
  return { value: { rating, content: content || null } };
}

module.exports = {
  PHONE_RE,
  USERNAME_RE,
  validateRegister,
  validateLogin,
  validateProfile,
  validateTask,
  validateCancel,
  validateReview
};
