const Customer = require("../controllers/customer");
const Auth = require("../controllers/auth");

module.exports = (fear) => {
    const router = fear.createRouter();
    const handler = fear.getHandler();

    // Client contact details: admin only.
    router.use(Auth.isAuthorized, Auth.isAdmin);

    router.get("/", handler.async(Customer.getCustomers));
    router.post("/", handler.async(Customer.addCustomer));
    router.get("/all", handler.async(Customer.all));
    router.post("/new", handler.async(Customer.create));
    router.route("/:id")
        .get(handler.async(Customer.read))
        .put(handler.async(Customer.update))
        .delete(handler.async(Customer.delete));

    return router;
};