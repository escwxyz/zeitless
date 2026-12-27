import { Link } from "@tanstack/react-router";

import { cn } from "@/lib/utils";
import type { CategoryNode } from "@/modules/ecommerce/catalogue/category-tree";

/** The page of a Category: the catalogue, filtered by nothing else. */
export function CategoryLink({
  category,
  ...props
}: Omit<React.ComponentProps<"a">, "children" | "href"> & {
  category: CategoryNode;
}) {
  return (
    <Link
      {...props}
      activeOptions={{ exact: true }}
      search={{ category: category.value }}
      to="/shop"
    >
      {category.label}
    </Link>
  );
}

/** Links to Categories, each with the ones under it indented below. */
export function CategoryList({
  categories,
  className,
  renderLink,
}: {
  categories: readonly CategoryNode[];
  className?: string;
  renderLink: (category: CategoryNode) => React.ReactNode;
}) {
  return (
    <ul className={cn("flex flex-col", className)}>
      {categories.map((category) => (
        <li key={category.value}>
          {renderLink(category)}
          {category.children.length === 0 ? null : (
            <CategoryList
              categories={category.children}
              className="pl-3"
              renderLink={renderLink}
            />
          )}
        </li>
      ))}
    </ul>
  );
}
