import axios from "axios";
import type { Unit } from "./units";

export const api = axios.create({
  // Same origin as the app: Caddy routes /api to the server in Docker, Vite's dev proxy
  // does it locally (vite.config.ts). Override with VITE_API_URL only if the API lives elsewhere.
  baseURL: import.meta.env.VITE_API_URL ?? "/api",
  withCredentials: true, // send cookies with every request
});

// No Authorization header needed — cookie is sent automatically
// Only redirect on 401 if not the password change endpoint
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      const url = err.config?.url ?? "";
      if (!url.includes("/me/password")) {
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
  /** admin list only: true until the user has chosen a password via their invite link */
  invitePending?: boolean;
}

/** Result of sending an invite. `inviteUrl` is only present when the email wasn't sent. */
export interface InviteResult {
  emailSent: boolean;
  inviteUrl?: string;
}

/**
 * Where a product lives, flattened by the server (see server/src/locationNames.ts).
 * A product stored directly in an area has spotId/spotName* = null.
 * Pick the display language with the helpers in src/location.ts.
 */
export interface LocationNames {
  areaId: number;
  areaNameEn: string;
  areaNameNl: string;
  spotId: number | null;
  spotNameEn: string | null;
  spotNameNl: string | null;
}

export interface Product extends LocationNames {
  id: number;
  name: string;
  category: string;
  categoryId: number;
  quantity: number;
  minQuantity: number;
  unit: Unit;
  /** the area or spot this product is stored in */
  locationId: number;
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

/** Fields sent when creating/updating a product. */
export type ProductInput = Pick<
  Product,
  "name" | "categoryId" | "quantity" | "minQuantity" | "unit" | "locationId" | "notes"
>;

/** A node from GET /api/locations: an area (parentId null) with its spots as children. */
export interface LocationNode {
  id: number;
  parentId: number | null;
  nameEn: string;
  nameNl: string;
  /** products stored directly here, not counting children */
  productCount: number;
  children: LocationNode[];
}

export interface MyMovement extends LocationNames {
  id: number;
  productId: number;
  productName: string;
  productUnit: Unit;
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
    api.post<{ user: User }>("/auth/login", { email, password }),
  logout: () => api.post("/auth/logout"),
  me: () => api.get<User>("/auth/me"),
  updateMe: (data: { firstName: string; lastName: string; phone?: string }) =>
    api.put<User>("/auth/me", data),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.put("/auth/me/password", { currentPassword, newPassword }),
  // Public: invite links (see server/src/passwordTokens.ts)
  inviteInfo: (token: string) =>
    api.get<{ firstName: string; email: string }>(`/auth/invite/${encodeURIComponent(token)}`),
  setPassword: (token: string, password: string) =>
    api.post<{ user: User }>("/auth/set-password", { token, password }),
};

export const productsApi = {
  list: (page = 1, limit = 15) =>
    api.get<Paginated<Product>>(`/products?page=${page}&limit=${limit}`),
  listAll: () => api.get<Product[]>("/products/all"),
  get: (id: number, page = 1) =>
    api.get<{ product: Product; movements: StockMovement[]; movementsPagination: Pagination }>(
      `/products/${id}?page=${page}`
    ),
  create: (data: ProductInput) => api.post<Product>("/products", data),
  update: (id: number, data: Partial<ProductInput>) => api.put<Product>(`/products/${id}`, data),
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

export const locationsApi = {
  list: () => api.get<LocationNode[]>("/locations"),
  // admin only
  create: (data: { nameEn: string; nameNl?: string; parentId?: number | null }) =>
    api.post<LocationNode>("/locations", data),
  update: (id: number, data: { nameEn: string; nameNl?: string }) =>
    api.put<LocationNode>(`/locations/${id}`, data),
  delete: (id: number) => api.delete(`/locations/${id}`),
};

export const movementsApi = {
  mine: (page = 1) => api.get<Paginated<MyMovement>>(`/movements/mine?page=${page}`),
};

export const adminApi = {
  users: (page = 1) => api.get<Paginated<User>>(`/admin/users?page=${page}`),
  // No password: the server emails an invite link (lang = language of that email)
  createUser: (data: { firstName: string; lastName: string; email: string; phone?: string; lang?: string }) =>
    api.post<{ user: User } & InviteResult>("/admin/users", data),
  resendInvite: (id: number, lang?: string) => api.post<InviteResult>(`/admin/users/${id}/invite`, { lang }),
  changeRole: (id: number, role: "admin" | "user") =>
    api.patch<User>(`/admin/users/${id}/role`, { role }),
  deleteUser: (id: number) => api.delete(`/admin/users/${id}`),
};
