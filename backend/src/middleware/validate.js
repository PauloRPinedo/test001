const { validationResult } = require('express-validator');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  return res.status(422).json({
    error: 'Dados inválidos.',
    details: errors.array().map(e => ({ field: e.path || e.param, message: e.msg })),
  });
};

module.exports = validate;
