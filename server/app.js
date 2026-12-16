import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import swaggerUi from 'swagger-ui-dist';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  // Хранилище находится в памяти процесса: после перезапуска сервера данные сбрасываются.
  const products = [];
  const criteria = [
    { id: 'performance', name: 'Производительность', weight: 1 },
    { id: 'quality', name: 'Качество', weight: 1 },
    { id: 'comfort', name: 'Удобство', weight: 1 }
  ];

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  app.get('/api/products', (_req, res) => res.json(products));

  app.post('/api/products', (req, res) => {
    const { name, category = 'Без категории', price = 0, description = '' } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Название товара обязательно' });
    }
    if (!Number.isFinite(Number(price)) || Number(price) < 0) {
      return res.status(400).json({ error: 'Цена должна быть неотрицательным числом' });
    }
    const product = {
      id: `p-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      name: name.trim(),
      category: String(category),
      price: Number(price),
      description: String(description),
      ratings: {}
    };
    products.push(product);
    return res.status(201).json(product);
  });

  app.delete('/api/products/:id', (req, res) => {
    const index = products.findIndex((item) => item.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Товар не найден' });
    products.splice(index, 1);
    return res.status(204).end();
  });

  app.get('/api/criteria', (_req, res) => res.json(criteria));

  app.post('/api/criteria', (req, res) => {
    const { name, weight = 1 } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Название критерия обязательно' });
    }
    if (!Number.isFinite(Number(weight)) || Number(weight) <= 0) {
      return res.status(400).json({ error: 'Вес критерия должен быть больше нуля' });
    }
    const criterion = {
      id: `c-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      name: name.trim(),
      weight: Number(weight)
    };
    criteria.push(criterion);
    return res.status(201).json(criterion);
  });

  app.delete('/api/criteria/:id', (req, res) => {
    const index = criteria.findIndex((item) => item.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Критерий не найден' });
    criteria.splice(index, 1);
    for (const product of products) delete product.ratings[req.params.id];
    return res.status(204).end();
  });

  app.put('/api/products/:id/ratings', (req, res) => {
    const product = products.find((item) => item.id === req.params.id);
    if (!product) return res.status(404).json({ error: 'Товар не найден' });
    const { criterionId, score } = req.body ?? {};
    if (!criteria.some((item) => item.id === criterionId)) {
      return res.status(400).json({ error: 'Неизвестный критерий' });
    }
    if (!Number.isInteger(score) || score < 1 || score > 10) {
      return res.status(400).json({ error: 'Оценка должна быть целым числом от 1 до 10' });
    }
    product.ratings[criterionId] = score;
    return res.json(product);
  });

  app.get('/api/compare', (req, res) => {
    const ids = String(req.query.ids ?? '').split(',').filter(Boolean);
    if (ids.length < 2) return res.status(400).json({ error: 'Укажите минимум два ID товаров через запятую' });
    const selected = ids.map((id) => products.find((item) => item.id === id));
    if (selected.some((item) => !item)) return res.status(404).json({ error: 'Один или несколько товаров не найдены' });

    const result = selected.map((product) => {
      let weightedSum = 0;
      let totalWeight = 0;
      for (const criterion of criteria) {
        const score = product.ratings[criterion.id];
        if (Number.isInteger(score)) {
          weightedSum += score * criterion.weight;
          totalWeight += criterion.weight;
        }
      }
      return {
        ...product,
        averageScore: totalWeight ? Number((weightedSum / totalWeight).toFixed(2)) : null
      };
    });
    return res.json({ criteria, products: result });
  });

  // Swagger UI для локального запуска контейнера; GitHub Pages публикует ту же спецификацию отдельно.
  const swaggerPath = swaggerUi.getAbsoluteFSPath();
  app.use('/swagger-assets', express.static(swaggerPath));
  app.get('/docs', (_req, res) => res.sendFile(path.resolve(__dirname, '../docs/index.html')));
  app.get('/openapi.yaml', (_req, res) => res.sendFile(path.resolve(__dirname, '../docs/openapi.yaml')));

  // В Docker собранный интерфейс раздаётся тем же сервером на корневом URL.
  const frontendPath = path.resolve(__dirname, '../dist');
  app.use(express.static(frontendPath));
  app.get('*', (_req, res, next) => {
    res.sendFile(path.join(frontendPath, 'index.html'), (error) => {
      if (error) next();
    });
  });

  return app;
}
