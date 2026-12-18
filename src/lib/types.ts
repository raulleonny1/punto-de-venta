export type UserRole = "admin" | "cashier" | "seller";

export type AppUser = {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: number;
};

export type Category = {
  id: string;
  name: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
};

export type AttributeKind = "color" | "size";

export type CatalogAttribute = {
  id: string;
  kind: AttributeKind;
  name: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
};

export type Product = {
  id: string;
  name: string;
  /** Precio de ahorro / precio a cobrar */
  price: number;
  /** Precio normal (tachado si es mayor que price) */
  priceNormal?: number;
  stock: number;
  barcode?: string;
  sku?: string;
  /** @deprecated Prefer imageThumb; puede ser pesado */
  imageUrl?: string;
  /** Miniatura liviana para listas */
  imageThumb?: string;
  description?: string;
  categoryId?: string;
  categoryName?: string;
  color?: string;
  size?: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
};

export type EventStatus = "draft" | "on_sale" | "closed";

export type VenueEvent = {
  id: string;
  title: string;
  date: number;
  venueName: string;
  rows: number;
  cols: number;
  priceBase: number;
  status: EventStatus;
  createdAt: number;
};

export type SeatStatus = "free" | "held" | "sold";

export type Seat = {
  id: string;
  row: string;
  number: number;
  status: SeatStatus;
  saleId?: string;
};

export type CartProductItem = {
  kind: "product";
  productId: string;
  name: string;
  price: number;
  qty: number;
  code?: string;
};

export type CartTicketItem = {
  kind: "ticket";
  eventId: string;
  eventTitle: string;
  seatId: string;
  label: string;
  price: number;
  qty: 1;
};

export type CartItem = CartProductItem | CartTicketItem;

export type PaymentMethod = "cash" | "card" | "transfer";

export type SaleType = "product" | "ticket" | "mixed";

export type SaleItem = {
  kind: "product" | "ticket";
  name: string;
  price: number;
  qty: number;
  productId?: string;
  eventId?: string;
  seatId?: string;
  label?: string;
};

export type SaleStatus = "pending" | "paid" | "cancelled";

export type Sale = {
  id: string;
  items: SaleItem[];
  total: number;
  paymentMethod?: PaymentMethod;
  cashierId?: string;
  cashierName?: string;
  sellerId?: string;
  sellerName?: string;
  ticketCode: string;
  status: SaleStatus;
  createdAt: number;
  paidAt?: number;
  type: SaleType;
};
