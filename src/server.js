const { app, iniciar } = require('./app');

iniciar().then(() => {
  app.listen(3000, () => console.log('API en http://localhost:3000'));
});