import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:3001/api",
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
      // Don't redirect on password change — wrong current password returns 401
      const url = err.config?.url ?? "";
      if (!url.includes("/me/password")) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/login";
      }
    }
    return Promise.reject(err);
  }
);

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: Pagination;
}

export interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: "admin" | "user";
  createdAt: string;
  updatedAt: string;
}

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
  userId: number | null;
  type: "restock" | "use" | "adjustment";
  quantity: number;
  note: string | null;
  createdAt: string;
  userName?: string | null;
  userLastName?: string | null;
}

export interface MyMovement {
  id: number;
  productId: number;
  productName: string;
  productUnit: string;
  type: "restock" | "use" | "adjustment";
  quantity: number;
  note: string | null;
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
  createdAt: string;
}

export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ token: string; user: User }>("/auth/login", { email, password }),
  me: () => api.get<User>("/auth/me"),
  updateMe: (data: { firstName: string; lastName: string; phone?: string }) =>
    api.put<User>("/auth/me", data),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.put("/auth/me/password", { currentPassword, newPassword }),
};

export const productsApi = {
  list: (page = 1, limit = 10) =>
    api.get<Paginated<Product>>(`/products?page=${page}&limit=${limit}`),
  listAll: () => api.get<Product[]>("/products/all"),
  get: (id: number, page = 1) =>
    api.get<{ product: Product; movements: StockMovement[]; movementsPagination: Pagination }>(
      `/products/${id}?page=${page}`
    ),
  create: (data: Omit<Product, "id" | "createdAt" | "updatedAt">) =>
    api.post<Product>("/products", data),
  update: (id: number, data: Partial<Product>) => api.put<Product>(`/products/${id}`, data),
  delete: (id: number) => api.delete(`/products/${id}`),
  pin: (id: number) => api.patch<{ pinned: boolean }>(`/products/${id}/pin`, {}),
  adjust: (
    id: number,
    payload: { type: "restock" | "use" | "adjustment"; quantity: number; note?: string }
  ) => api.post<Product>(`/products/${id}/adjust`, payload),
};

export const categoriesApi = {
  list: () => api.get<Category[]>("/categories"),
  create: (name: string) => api.post<Category>("/categories", { name }),
  delete: (id: number) => api.delete(`/categories/${id}`),
};

export const movementsApi = {
  mine: (page = 1) => api.get<Paginated<MyMovement>>(`/movements/mine?page=${page}`),
};

export const adminApi = {
  users: (page = 1) => api.get<Paginated<User>>(`/admin/users?page=${page}`),
  createUser: (data: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    password: string;
    lang?: string;
  }) => api.post<User>("/admin/users", data),
  changeRole: (id: number, role: "admin" | "user") =>
    api.patch<User>(`/admin/users/${id}/role`, { role }),
  deleteUser: (id: number) => api.delete(`/admin/users/${id}`),
};
