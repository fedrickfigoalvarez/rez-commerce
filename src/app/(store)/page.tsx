import {
  HomeBestSellingProducts,
  HomeCategories,
  HomeFeaturedProducts,
  HomeLatestProducts,
} from "@/components/storefront/home-sections";
import { HomeHero } from "@/components/storefront/home-hero";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <HomeHero />
      <HomeCategories />
      <HomeLatestProducts />
      <HomeFeaturedProducts />
      <HomeBestSellingProducts />
    </main>
  );
}
