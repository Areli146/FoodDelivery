import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore"
import { db } from "@/lib/firebase"

export type OrderStatus = "preparing" | "on-the-way" | "delivered"

export interface OrderItem {
  id: string
  name: string
  price: number
  quantity: number
  image?: string
}

export interface CustomerInfo {
  fullName: string
  email: string
  phone: string
  address: string
  city: string
  zipCode: string
  notes: string
}

export interface OrderData {
  orderId: string
  userId?: string | null
  userEmail?: string | null
  items: OrderItem[]
  totalPrice: number
  deliveryFee: number
  grandTotal: number
  customerInfo: CustomerInfo
  orderDate: string
  status: OrderStatus
  createdAt?: unknown
  updatedAt?: unknown
}

export const deliveryFee = 3.99

export async function createOrder(orderData: OrderData) {
  const orderRef = doc(db, "orders", orderData.orderId)

  await setDoc(orderRef, {
    ...orderData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export function listenToOrder(
  orderId: string,
  onOrder: (order: OrderData | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const orderRef = doc(db, "orders", orderId)

  return onSnapshot(
    orderRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onOrder(null)
        return
      }

      onOrder({ ...snapshot.data(), orderId: snapshot.id } as OrderData)
    },
    (error) => {
      onError?.(error)
    },
  )
}

export function listenToRecentOrders(
  onOrders: (orders: OrderData[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const ordersQuery = query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(50))

  return onSnapshot(
    ordersQuery,
    (snapshot) => {
      const orders = snapshot.docs.map((orderDoc) => ({ ...orderDoc.data(), orderId: orderDoc.id }) as OrderData)
      onOrders(orders)
    },
    (error) => {
      onError?.(error)
    },
  )
}

export function listenToUserOrders(
  userId: string,
  onOrders: (orders: OrderData[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const ordersQuery = query(collection(db, "orders"), where("userId", "==", userId), limit(50))

  return onSnapshot(
    ordersQuery,
    (snapshot) => {
      const orders = snapshot.docs
        .map((orderDoc) => ({ ...orderDoc.data(), orderId: orderDoc.id }) as OrderData)
        .sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime())

      onOrders(orders)
    },
    (error) => {
      onError?.(error)
    },
  )
}

export async function updateOrderStatus(orderId: string, status: OrderStatus) {
  const orderRef = doc(db, "orders", orderId)

  await updateDoc(orderRef, {
    status,
    updatedAt: serverTimestamp(),
  })
}
