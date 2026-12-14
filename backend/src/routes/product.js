const Product = require("../controllers/product");

module.exports = (fear) => {
      const router = fear.createRouter();
      const validator = fear.getValidator();
    const handler = fear.getHandler();
    const joi = fear.getJoi();

      router.get("/", Product.list)
            .get("/all", joi.validate(joi.schemas.pagination, "query"), Product.all)
            .post("/new", Product.create)
            .get("/edit/:id", Product.read);

      router.route("/search").post(Product.search);
      router.route("/featured").get(Product.featured);
      router.route("/one").get(Product.read);
      router.route("/:id")
            .get(joi.validate(joi.schemas.mongoIdParam, "params"), Product.read)
            .put(Product.update)
            .delete(handler.async(Product.delete));

      return router;
};