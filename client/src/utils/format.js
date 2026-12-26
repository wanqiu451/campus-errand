export const taskStatusMap = {
  pending: '待接单',
  accepted: '已接单',
  delivered: '已送达',
  completed: '已完成',
  cancelled: '已取消'
};

export const taskStatusType = {
  pending: 'warning',
  accepted: 'primary',
  delivered: 'success',
  completed: 'success',
  cancelled: 'info'
};

export const orderStatusMap = {
  accepted: '已接单',
  delivered: '已送达',
  completed: '已完成',
  cancelled: '已取消'
};

export const orderStatusType = {
  accepted: 'primary',
  delivered: 'success',
  completed: 'success',
  cancelled: 'info'
};

export const roleMap = {
  student: '学生用户',
  admin: '管理员'
};

export function formatTime(value) {
  if (!value) return '-';
  return String(value).slice(0, 16);
}

export function toInputTime(value) {
  if (!value) return '';
  return String(value).slice(0, 16).replace(' ', 'T');
}

export function formatDeadline(value) {
  if (!value) return '-';
  const text = String(value);
  const date = new Date(text.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return text.slice(0, 16);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  return `${month}-${day} ${hour}:${minute}`;
}

export function money(value) {
  return Number(value || 0).toFixed(2);
}
