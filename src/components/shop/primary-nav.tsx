import { CaretDownIcon } from "@phosphor-icons/react";
import { getRouteApi, Link } from "@tanstack/react-router";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@ui-sdk/react/navigation-menu";

import type { CategoryNode } from "@/modules/ecommerce/catalogue/category-tree";

import { CategoryLink, CategoryList } from "./category-list";

const layout = getRouteApi("/_frontend");

const navLinkClass =
  "eyebrow text-ink-secondary hover:text-ink inline-flex min-h-10 shrink-0 items-center px-1 whitespace-nowrap transition-colors data-[status=active]:text-ink";

const subcategoryLink = (category: CategoryNode) => (
  <NavigationMenuLink
    className="text-ink-secondary hover:text-ink data-[status=active]:text-ink inline-flex min-h-8 items-center text-sm transition-colors data-[status=active]:font-medium"
    render={<CategoryLink category={category} />}
  />
);

export function PrimaryNav() {
  const { facets, nextDrop } = layout.useLoaderData();

  return (
    <NavigationMenu aria-label="Primary" className="hidden xl:block">
      <NavigationMenuList className="flex items-center gap-1 min-[1400px]:gap-3">
        <NavigationMenuItem>
          <NavigationMenuLink
            className={navLinkClass}
            render={
              <Link
                activeOptions={{ exact: true, includeSearch: false }}
                to="/shop"
              />
            }
          >
            Catalogue
          </NavigationMenuLink>
        </NavigationMenuItem>
        {facets.categories.length === 0 ? null : (
          <NavigationMenuItem value="categories">
            <NavigationMenuTrigger
              className={`${navLinkClass} data-open:text-ink group cursor-pointer gap-1.5`}
            >
              Categories
              <CaretDownIcon
                aria-hidden="true"
                className="size-3 transition-transform group-data-open:rotate-180 motion-reduce:transition-none"
              />
            </NavigationMenuTrigger>
            {/* Kept in the page while closed, so the server's HTML has every Category's link */}
            <NavigationMenuContent
              align="start"
              className="border-hairline-strong bg-surface-elevated text-ink border shadow-xl transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none"
              collisionPadding={20}
              keepMounted
              sideOffset={8}
            >
              <ul className="grid max-w-2xl grid-flow-row grid-cols-3 gap-x-10 gap-y-7 p-7 lg:grid-cols-4">
                {facets.categories.map((category) => (
                  <li className="min-w-28" key={category.value}>
                    <NavigationMenuLink
                      className="eyebrow text-ink inline-flex min-h-8 items-center underline-offset-4 hover:underline data-[status=active]:underline"
                      render={<CategoryLink category={category} />}
                    />
                    {category.children.length === 0 ? null : (
                      <CategoryList
                        categories={category.children}
                        renderLink={subcategoryLink}
                      />
                    )}
                  </li>
                ))}
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>
        )}
        <NavigationMenuItem>
          <NavigationMenuLink
            className={navLinkClass}
            render={<Link to="/brands" />}
          >
            Brands
          </NavigationMenuLink>
        </NavigationMenuItem>
        {nextDrop === null ? null : (
          <NavigationMenuItem>
            <NavigationMenuLink
              className={`${navLinkClass} gap-2`}
              render={
                <Link params={{ slug: nextDrop.slug }} to="/drops/$slug" />
              }
            >
              <span aria-hidden="true" className="status-dot" />
              <span className="max-w-14 truncate min-[1400px]:max-w-24">
                {nextDrop.name}
              </span>
            </NavigationMenuLink>
          </NavigationMenuItem>
        )}
        <NavigationMenuItem>
          <NavigationMenuLink
            className={navLinkClass}
            render={<Link to="/archive" />}
          >
            Archive
          </NavigationMenuLink>
        </NavigationMenuItem>
        <NavigationMenuItem>
          <NavigationMenuLink
            className={navLinkClass}
            render={<Link to="/journal" />}
          >
            Journal
          </NavigationMenuLink>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  );
}
