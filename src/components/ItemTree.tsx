import { useMemo, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "@/src/components/ThemeProvider";
import { descendants, indexChildren } from "@/src/lib/itemTree";
import { useUI } from "./ui";
import { PackingDetails } from "./PackingDetails";

type Item = {
  id: string;
  name: string;
  parent_item_id: string | null;
  quantity: number;
  fill_percent: number | null;
};

// Shared nested list for inventory, kit selection, packing and trip history.
// Callers supply the row action while this component owns expansion and depth.
export function ItemTree<T extends Item>({
  items,
  roots,
  renderItem,
  matches,
  summary,
}: {
  items: T[];
  roots: T[];
  renderItem: (item: T) => ReactNode;
  matches?: (item: T) => boolean;
  summary?: (children: T[]) => string;
}) {
  const { colors } = useTheme();
  const ui = useUI();

  const [open, setOpen] = useState<Record<string, boolean>>({});
  const childrenByParent = useMemo(() => indexChildren(items), [items]);
  const render = (
    item: T,
    depth: number,
    ancestors: Set<string>,
  ): ReactNode => {
    // Keep a parent when any descendant matches a checklist filter. The
    // ancestor set also prevents a bad imported cycle from recursing forever.
    if (ancestors.has(item.id)) return null;
    const nested = descendants(items, item.id, childrenByParent);
    if (matches && !matches(item) && !nested.some(matches)) return null;
    const children = childrenByParent.get(item.id) ?? [];
    // Filtered results start open so matching sub-items are immediately visible.
    const expanded = open[item.id] ?? !!matches;
    const path = new Set([...ancestors, item.id]);
    return (
      <View key={item.id}>
        <View style={[ui.separator, { marginLeft: Math.min(depth, 4) * 16 }]} />
        <View
          style={{
            padding: 12,
            paddingLeft: 12 + Math.min(depth, 4) * 16,
            gap: 8,
          }}
        >
          {renderItem(item)}
          <PackingDetails
            quantity={item.quantity}
            fillPercent={item.fill_percent}
          />
          {children.length ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${expanded ? "Collapse" : "Expand"} ${item.name} sub-items`}
              accessibilityState={{ expanded }}
              onPress={() =>
                setOpen((previous) => ({ ...previous, [item.id]: !expanded }))
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                minHeight: 44,
                paddingHorizontal: 12,
                borderRadius: 12,
                backgroundColor: colors.yellow,
              }}
            >
              <Ionicons
                name={expanded ? "chevron-up" : "chevron-down"}
                size={18}
                color={colors.text}
              />
              <Text style={{ color: colors.text, flex: 1, fontWeight: "600" }}>
                {summary
                  ? summary(nested)
                  : `${nested.length} sub-item${nested.length === 1 ? "" : "s"}`}
              </Text>
            </Pressable>
          ) : null}
        </View>
        {expanded
          ? children.map((child) => render(child, depth + 1, path))
          : null}
      </View>
    );
  };
  return <View>{roots.map((item) => render(item, 0, new Set()))}</View>;
}
