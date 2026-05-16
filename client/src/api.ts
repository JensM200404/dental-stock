import axios from "axios";

export const api = axios.create({
  baseURL: "http://localhost:3001/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export interface Product {
  id: number;
  name: string;
  category: string;
  quantity: number;
  minQuantity: number;
  unit: string;
  location: string;
  notes: string | null;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id: number;
  productId: number;
  type: "restock" | "use" | "adjustment";
  quantity: number;
  note: string | null;
  createdAt: string;
}

export const authApi = {
  login: (password: string) =>
    api.post<{ token: string }>("/auth/login", { password }),
};

export const productsApi = {
  list: () => api.get<Product[]>("/products"),
  get: (id: number) =>
    api.get<{ product: Product; movements: StockMovement[] }>(`/products/${id}`),
  create: (data: Omit<Product, "id" | "createdAt" | "updatedAt">) =>
    api.post<Product>("/products", data),
  update: (id: number, data: Partial<Product>) =>
    api.put<Product>(`/products/${id}`, data),
  delete: (id: number) => api.delete(`/products/${id}`),
  pin: (id: number) => api.patch<Product>(`/products/${id}/pin`, {}),
  adjust: (
    id: number,
    payload: { type: "restock" | "use" | "adjustment"; quantity: number; note?: string }
  ) => api.post<Product>(`/products/${id}/adjust`, payload),
};

export interface Category {
  id: number;
  name: string;
  createdAt: string;
}

export const categoriesApi = {
  list: () => api.get<Category[]>("/categories"),
  create: (name: string) => api.post<Category>("/categories", { name }),
  delete: (id: number) => api.delete(`/categories/${id}`),
};
