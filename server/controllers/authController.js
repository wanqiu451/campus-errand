'use strict';

const bcrypt = require('bcryptjs');
const userModel = require('../models/userModel');
const rosterModel = require('../models/rosterModel');
const { validateRegister, validateLogin, validateProfile } = require('../utils/validate');
const { signToken } = require('../utils/jwt');
const { ok, fail } = require('../utils/response');

async function register(req, res) {
  const { error, value } = validateRegister(req.body);
  if (error) return fail(res, 400, error);

  const rosterCheck = rosterModel.verify(value.student_no, value.real_name);
  if (!rosterCheck.ok) {
    return fail(res, 400, rosterCheck.message);
  }

  if (await userModel.findByUsername(value.username)) {
    return fail(res, 409, '用户名已存在');
  }
  if (await userModel.findByPhone(value.phone)) {
    return fail(res, 409, '手机号已被注册');
  }
  if (await userModel.findByStudentNo(rosterCheck.record.student_no)) {
    return fail(res, 409, '该学号已注册，一个人只能注册一个账号');
  }

  try {
    const passwordHash = await bcrypt.hash(value.password, 10);
    const id = await userModel.create({
      username: value.username,
      password_hash: passwordHash,
      real_name: rosterCheck.record.name,
      phone: value.phone,
      student_no: rosterCheck.record.student_no
    });
    const user = await userModel.findById(id);
    return ok(res, { user, token: signToken(user) }, '注册成功');
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      return fail(res, 409, '用户名、手机号或学号已被注册，一个人只能注册一个账号');
    }
    throw err;
  }
}

async function login(req, res) {
  const { error, value } = validateLogin(req.body);
  if (error) return fail(res, 400, error);

  const record = await userModel.findByIdentifier(value.account);
  if (!record) return fail(res, 404, '该手机号/用户名尚未注册，请先注册');
  if (Number(record.status) !== 1) return fail(res, 403, '账号已被禁用');
  if (Number(record.is_locked) === 1) {
    const minutes = Math.max(1, Math.ceil(Number(record.lock_seconds || 0) / 60));
    return fail(res, 423, `账号已冻结，请${minutes}分钟后再试`);
  }

  const matched = await bcrypt.compare(value.password, record.password_hash);
  if (!matched) {
    const nextCount = Number(record.login_fail_count || 0) + 1;
    if (nextCount >= 3) {
      await userModel.freezeAccount(record.id);
      return fail(res, 401, '连续3次密码错误，账号已冻结15分钟');
    }
    await userModel.setLoginFailCount(record.id, nextCount);
    return fail(res, 401, `手机号/用户名或密码错误，还可尝试${3 - nextCount}次`);
  }
  await userModel.resetLoginSecurity(record.id);

  const user = await userModel.findById(record.id);
  return ok(res, { user, token: signToken(user) }, '登录成功');
}

async function me(req, res) {
  return ok(res, { user: req.user });
}

async function updateProfile(req, res) {
  const { error, value } = validateProfile(req.body);
  if (error) return fail(res, 400, error);

  const existing = await userModel.findByPhone(value.phone);
  if (existing && Number(existing.id) !== Number(req.user.id)) {
    return fail(res, 409, '手机号已被其他账号使用');
  }
  if (req.user.role !== 'admin') {
    if (!value.student_no) {
      return fail(res, 400, '请输入学号');
    }
    const identityChanged = value.real_name !== req.user.real_name || value.student_no !== (req.user.student_no || '');
    if (identityChanged) {
      const rosterCheck = rosterModel.verify(value.student_no, value.real_name);
      if (!rosterCheck.ok) {
        return fail(res, 400, rosterCheck.message);
      }
      value.real_name = rosterCheck.record.name;
      value.student_no = rosterCheck.record.student_no;
    }
  }

  if (value.student_no) {
    const existingNo = await userModel.findByStudentNo(value.student_no);
    if (existingNo && Number(existingNo.id) !== Number(req.user.id)) {
      return fail(res, 409, '该学号已被其他账号使用，一个人只能注册一个账号');
    }
  }

  try {
    await userModel.updateProfile(req.user.id, value);
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      return fail(res, 409, '手机号或学号已被其他账号使用，一个人只能注册一个账号');
    }
    throw err;
  }
  const user = await userModel.findById(req.user.id);
  return ok(res, { user }, '资料已更新');
}

async function changePassword(req, res) {
  const oldPassword = typeof req.body.old_password === 'string' ? req.body.old_password : '';
  const newPassword = typeof req.body.new_password === 'string' ? req.body.new_password : '';
  if (!oldPassword || !newPassword) return fail(res, 400, '请输入原密码和新密码');
  if (newPassword.length < 6 || newPassword.length > 30) {
    return fail(res, 400, '新密码长度须为6-30位');
  }

  const record = await userModel.findByIdWithPassword(req.user.id);
  const matched = await bcrypt.compare(oldPassword, record.password_hash);
  if (!matched) return fail(res, 400, '原密码不正确');

  const hash = await bcrypt.hash(newPassword, 10);
  await userModel.updatePassword(req.user.id, hash);
  return ok(res, null, '密码修改成功');
}

module.exports = { register, login, me, updateProfile, changePassword };
