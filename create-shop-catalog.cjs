const ownerId = "REPLACE_WITH_OFFICE_REPORT_OWNER_ID";

if (ownerId === "REPLACE_WITH_OFFICE_REPORT_OWNER_ID" || !ownerId.trim()) {
  throw new Error("Set the Office Report ownerId before creating the view.");
}

const database = db.getSiblingDB("dailydata");
const pipeline = [
  { $match: { ownerId, archivedAt: null } },
  {
    $lookup: {
      from: "categories", localField: "categoryId", foreignField: "_id",
      pipeline: [{ $match: { ownerId } }, { $project: { name: 1 } }],
      as: "categoryRows",
    },
  },
  {
    $lookup: {
      from: "purchases", localField: "_id", foreignField: "items.productId",
      let: { productId: "$_id" },
      pipeline: [
        { $match: { ownerId } }, { $unwind: "$items" },
        { $match: { $expr: { $eq: ["$items.productId", "$$productId"] } } },
        { $group: { _id: null, quantity: { $sum: "$items.quantity" } } },
      ],
      as: "purchases",
    },
  },
  { $set: { saleProductKeys: ["$_id", { $toString: "$_id" }] } },
  {
    $lookup: {
      from: "sales", localField: "saleProductKeys", foreignField: "items.productId",
      let: { productKeys: "$saleProductKeys" },
      pipeline: [
        { $match: { ownerId } }, { $unwind: "$items" },
        { $match: { $expr: { $in: ["$items.productId", "$$productKeys"] } } },
        { $group: { _id: null, quantity: { $sum: { $ifNull: ["$items.stockQuantity", "$items.quantity"] } } } },
      ],
      as: "sales",
    },
  },
  {
    $project: {
      name: 1, code: 1, unit: 1,
      category: { $ifNull: [{ $first: "$categoryRows.name" }, ""] },
      price: "$sellingPrice",
      stock: {
        $subtract: [
          { $add: ["$openingQuantity", { $ifNull: [{ $first: "$purchases.quantity" }, 0] }] },
          { $ifNull: [{ $first: "$sales.quantity" }, 0] },
        ],
      },
    },
  },
];

database.createView("shop_catalog", "products", pipeline);