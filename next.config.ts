import type { NextConfig } from "next";

// 说明：本轮不使用 Cache Components（cacheComponents），
// 因为内容全站公开、纯 SSG，需要 dynamicParams = false 来避免未知路由被按需渲染。
const nextConfig: NextConfig = {};

export default nextConfig;
