/// <reference path="../pb_data/types.d.ts" />

onRecordCreateRequest((e) => {
  const body = e.requestInfo().body;
  if (body.password !== undefined) {
    const password = String(body.password || '');
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
      throw new BadRequestError('Kata sandi minimal 8 karakter dengan setidaknya satu huruf dan satu angka.');
    }
  }
  e.next();
}, 'users');

onRecordUpdateRequest((e) => {
  const body = e.requestInfo().body;
  if (body.password !== undefined) {
    const password = String(body.password || '');
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
      throw new BadRequestError('Kata sandi minimal 8 karakter dengan setidaknya satu huruf dan satu angka.');
    }
  }
  e.next();
}, 'users');

onRecordConfirmPasswordResetRequest((e) => {
  const password = String(e.requestInfo().body.password || '');
  if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    throw new BadRequestError('Kata sandi minimal 8 karakter dengan setidaknya satu huruf dan satu angka.');
  }
  e.next();
}, 'users');
