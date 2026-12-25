// API 封装：与后端 REST 接口交互
const API = {
  async request(method, url, body) {
    const opts = { method, headers: {} };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(url, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || ('HTTP ' + res.status));
    }
    return data;
  },

  // 列表
  list() { return this.request('GET', '/api/topologies'); },

  // 创建
  create(title) { return this.request('POST', '/api/topologies', { title }); },

  // 获取详情
  get(id) { return this.request('GET', '/api/topologies/' + id); },

  // 更新
  update(id, title, content) { return this.request('PUT', '/api/topologies/' + id, { title, content }); },

  // 删除
  remove(id) { return this.request('DELETE', '/api/topologies/' + id); },
};
