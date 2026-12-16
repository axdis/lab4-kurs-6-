import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const DEFAULT_SERVER = 'http://localhost:3000';

function App() {
  const [server, setServer] = useState(localStorage.getItem('productCompareServer') || DEFAULT_SERVER);
  const [draftServer, setDraftServer] = useState(server);
  const [products, setProducts] = useState([]);
  const [criteria, setCriteria] = useState([]);
  const [selected, setSelected] = useState([]);
  const [message, setMessage] = useState('');
  const [productForm, setProductForm] = useState({ name: '', category: '', price: '', description: '' });
  const [criterionForm, setCriterionForm] = useState({ name: '', weight: '1' });

  const api = async (path, options = {}) => {
    const response = await fetch(`${server.replace(/\/+$/, '')}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || `Ошибка сервера: ${response.status}`);
    }
    return response.status === 204 ? null : response.json();
  };

  const refresh = async () => {
    try {
      const [nextProducts, nextCriteria] = await Promise.all([api('/api/products'), api('/api/criteria')]);
      setProducts(nextProducts);
      setCriteria(nextCriteria);
      setSelected((current) => current.filter((id) => nextProducts.some((item) => item.id === id)));
      setMessage('');
    } catch (error) {
      setMessage(`Не удалось связаться с сервером: ${error.message}`);
    }
  };

  useEffect(() => { refresh(); }, [server]);

  const comparison = useMemo(() => products.filter((item) => selected.includes(item.id)), [products, selected]);

  const saveServer = (event) => {
    event.preventDefault();
    const value = draftServer.trim().replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(value)) {
      setMessage('Укажите полный адрес, например http://localhost:3000');
      return;
    }
    localStorage.setItem('productCompareServer', value);
    setServer(value);
    setMessage('Адрес сервера сохранён в этом браузере.');
  };

  const addProduct = async (event) => {
    event.preventDefault();
    try {
      await api('/api/products', { method: 'POST', body: JSON.stringify({ ...productForm, price: Number(productForm.price || 0) }) });
      setProductForm({ name: '', category: '', price: '', description: '' });
      await refresh();
    } catch (error) { setMessage(error.message); }
  };

  const addCriterion = async (event) => {
    event.preventDefault();
    try {
      await api('/api/criteria', { method: 'POST', body: JSON.stringify({ ...criterionForm, weight: Number(criterionForm.weight) }) });
      setCriterionForm({ name: '', weight: '1' });
      await refresh();
    } catch (error) { setMessage(error.message); }
  };

  const rate = async (productId, criterionId, score) => {
    try {
      await api(`/api/products/${productId}/ratings`, {
        method: 'PUT', body: JSON.stringify({ criterionId, score: Number(score) })
      });
      await refresh();
    } catch (error) { setMessage(error.message); }
  };

  const removeProduct = async (id) => {
    try { await api(`/api/products/${id}`, { method: 'DELETE' }); await refresh(); }
    catch (error) { setMessage(error.message); }
  };

  const toggleSelected = (id) => setSelected((current) => current.includes(id)
    ? current.filter((item) => item !== id) : [...current, id]);

  return (
    <main className="container">
      <header className="hero">
        <p className="eyebrow">PRODUCT COMPARE PLATFORM</p>
        <h1>Сравнивайте товары по своим правилам</h1>
        <p className="subtitle">Добавляйте товары, задавайте критерии и выставляйте оценки от 1 до 10.</p>
      </header>

      <section className="panel">
        <h2>Подключение к серверу</h2>
        <form className="server-form" onSubmit={saveServer}>
          <input aria-label="Адрес сервера" value={draftServer} onChange={(e) => setDraftServer(e.target.value)} placeholder="http://localhost:3000" />
          <button type="submit">Сохранить адрес</button>
        </form>
        <p className="hint">Адрес сохраняется в localStorage. Для локального запуска обычно используется http://localhost:3000.</p>
      </section>

      {message && <div className="notice" role="status">{message}</div>}

      <div className="two-columns">
        <section className="panel">
          <h2>Добавить товар</h2>
          <form className="stack" onSubmit={addProduct}>
            <input required aria-label="Название товара" placeholder="Название" value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} />
            <input aria-label="Категория" placeholder="Категория" value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })} />
            <input aria-label="Цена" type="number" min="0" step="0.01" placeholder="Цена" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} />
            <textarea aria-label="Описание" placeholder="Описание" value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} />
            <button type="submit">Добавить товар</button>
          </form>
        </section>

        <section className="panel">
          <h2>Свой критерий</h2>
          <form className="stack" onSubmit={addCriterion}>
            <input required aria-label="Название критерия" placeholder="Например, автономность" value={criterionForm.name} onChange={(e) => setCriterionForm({ ...criterionForm, name: e.target.value })} />
            <label>Вес критерия <input aria-label="Вес критерия" type="number" min="0.1" step="0.1" value={criterionForm.weight} onChange={(e) => setCriterionForm({ ...criterionForm, weight: e.target.value })} /></label>
            <button type="submit">Добавить критерий</button>
          </form>
          <p className="hint">Вес влияет на итоговую средневзвешенную оценку.</p>
        </section>
      </div>

      <section className="panel">
        <div className="section-heading">
          <div><h2>Товары и оценки</h2><p className="hint">Выберите минимум два товара для сравнения.</p></div>
          <button className="secondary" onClick={refresh} type="button">Обновить</button>
        </div>
        {products.length === 0 ? <p className="empty">Пока нет товаров. Добавьте первый товар выше.</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Товар</th><th>Категория</th><th>Цена</th>{criteria.map((c) => <th key={c.id}>{c.name}<small>Вес: {c.weight}</small></th>)}<th>Сравнение</th><th /></tr></thead>
              <tbody>{products.map((product) => (
                <tr key={product.id}>
                  <td><strong>{product.name}</strong><small>{product.description}</small></td>
                  <td>{product.category}</td><td>{product.price}</td>
                  {criteria.map((criterion) => <td key={criterion.id}>
                    <select aria-label={`${product.name}: ${criterion.name}`} value={product.ratings[criterion.id] || ''} onChange={(e) => rate(product.id, criterion.id, e.target.value)} >
                      <option value="">—</option>{Array.from({ length: 10 }, (_, i) => i + 1).map((score) => <option key={score} value={score}>{score}</option>)}
                    </select>
                  </td>)}
                  <td><input aria-label={`Выбрать ${product.name} для сравнения`} type="checkbox" checked={selected.includes(product.id)} onChange={() => toggleSelected(product.id)} /></td>
                  <td><button className="danger" type="button" onClick={() => removeProduct(product.id)}>Удалить</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Сравнение</h2>
        {comparison.length < 2 ? <p className="empty">Отметьте галочками два или более товара в таблице выше.</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Критерий</th>{comparison.map((p) => <th key={p.id}>{p.name}</th>)}</tr></thead>
              <tbody>
                <tr><td>Цена</td>{comparison.map((p) => <td key={p.id}>{p.price}</td>)}</tr>
                {criteria.map((c) => <tr key={c.id}><td>{c.name} (вес {c.weight})</td>{comparison.map((p) => <td key={p.id}>{p.ratings[c.id] ?? 'Нет оценки'}</td>)}</tr>)}
                <tr className="total"><td>Итоговый балл</td>{comparison.map((p) => {
                  const weighted = criteria.reduce((acc, c) => acc + (p.ratings[c.id] ? p.ratings[c.id] * c.weight : 0), 0);
                  const weights = criteria.reduce((acc, c) => acc + (p.ratings[c.id] ? c.weight : 0), 0);
                  return <td key={p.id}>{weights ? (weighted / weights).toFixed(2) : 'Нет оценок'}</td>;
                })}</tr>
              </tbody>
            </table>
          </div>
        )}
      </section>
      <footer>Product Compare · учебный проект · API <a href={`${server}/docs`} target="_blank" rel="noreferrer">Swagger UI</a></footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
