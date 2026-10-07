export type Category = {
  id: string;
  name: string;
  icon: string;
  created_at: string;
};

export type OwnedItem = {
  id: string;
  quantity: number;
  fill_percent: number | null;
  parent_item_id: string | null;
  name: string;
  description: string | null;
  category_id: string;
  category_name?: string;
  category_icon?: string;
  image_uri: string | null;
  created_at: string;
};

export type Kit = {
  id: string;
  name: string;
  description: string | null;
  image_uri: string | null;
  created_at: string;
  updated_at: string;
  item_count?: number;
};

export type KitItemRow = OwnedItem & {
  kit_id: string;
  owned_item_id: string;
  is_essential: number;
  selected?: boolean;
};

export type Trip = {
  scheduled_at: string | null;
  ready_at: string | null;
  latitude: number | null;
  longitude: number | null;
  pin_sticker: string;
  pin_color: string;
  place_name: string;
  updated_at: string | null;
  post_count?: number;
  cover_uri?: string | null;
  id: string;
  name: string;
  kit_id: string | null;
  kit_name: string | null;
  start_date: string;
  end_date: string | null;
  status: "active" | "completed";
  journal_text: string | null;
  rating: number | null;
  created_at: string;
  packed_count?: number;
  total_count?: number;
};

// Trip items snapshot names, quantities and fill targets when a kit is selected.
// Inventory edits must not rewrite what was packed on an earlier trip.
export type TripItem = {
  id: string;
  quantity: number;
  fill_percent: number | null;
  parent_item_id: string | null;
  trip_id: string;
  owned_item_id: string | null;
  name: string;
  category_id: string | null;
  category_name: string;
  category_icon: string;
  is_essential: number;
  is_packed: number;
  sort_order: number;
};

export type TripPhoto = {
  id: string;
  trip_id: string;
  uri: string;
};

// Map/list projection of a trip. `title` is the map's name for the trip's `name`;
// this compatibility shape does not represent a second, separate adventure.
export type Journal = {
  start_date?: string;
  scheduled_at?: string | null;
  packed_count?: number;
  total_count?: number;
  status?: string;
  pin_color: string;
  place_name: string;
  pin_sticker: string;
  id: string;
  title: string;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
  post_count?: number;
  cover_uri?: string | null;
};

export type JournalPost = {
  id: string;
  journal_id: string;
  image_uri: string | null;
  description: string;
  emoji: string;
  mood: string;
  created_at: string;
};
