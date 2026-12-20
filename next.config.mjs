export default {
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};
