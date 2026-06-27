// Template: List Hook
// Copy this pattern for new list endpoints

import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import type { PaginatedResponse } from '@/types/api';

// 1. Define backend response shape (uses "meta" not "pagination")
interface ItemsListResponse {
  success: boolean;
  data: Item[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

// 2. Define query parameters
interface ItemListParams {
  page?: number;
  limit?: number;
  search?: string;
  // Add filter params as needed
}

// 3. Hook with transformation
export function useItems(params: ItemListParams = {}) {
  return useQuery({
    queryKey: ['items', params],
    queryFn: async () => {
      const response = await api.get<ItemsListResponse>('/items', { params });

      // 4. CRITICAL: Transform meta → pagination
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,  // ← TRANSFORM HERE
        //          ^^^^^^^^^^^^^^^^^^
        //          Backend sends "meta", frontend PaginatedResponse<T> expects "pagination"
      } as PaginatedResponse<Item>;
    },
  });
}

// For reference: PaginatedResponse<T> type
// interface PaginatedResponse<T> {
//   success: boolean;
//   data: T[];
//   pagination: {
//     page: number;
//     limit: number;
//     total: number;
//     totalPages: number;
//     hasNextPage: boolean;
//     hasPrevPage: boolean;
//   };
// }

// Usage in page component:
// const { data, isLoading } = useItems({ page: 1, limit: 20 });
// const items = data?.data || [];
// const pagination = data?.pagination;
