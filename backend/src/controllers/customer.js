const mongoose = require("mongoose");
const Customer = require("../models/customer");
const methods = require("./crud");
const REQ = require("./request");

const EDITABLE = ["businessName", "industry", "website", "contact", "address", "status", "notes"];
const NESTED = ["website", "contact", "address"];
const SORTABLE = ["businessName", "status", "createdAt", "updatedAt"];

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

const handleError = (res, error, message) => {
    if (error.name === "ValidationError") {
        const errors = {};
        Object.keys(error.errors).forEach((field) => { errors[field] = [error.errors[field].message]; });
        return REQ.fail(res, 400, message, errors);
    }
    if (error.code === 11000) {
        return REQ.fail(res, 409, "A customer with this website domain already exists");
    }
    console.error(`[customer] ${message}:`, error);
    return REQ.fail(res, 500, message, error);
};

/** GET /  ?page=&limit=&status=&keyword=&sort=&order= */
const getCustomers = (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const { status, keyword } = req.query;
    const sort = SORTABLE.includes(req.query.sort) ? req.query.sort : "businessName";
    const order = req.query.order === "desc" ? -1 : 1;

    const filter = {};
    if (typeof status === "string" && status) filter.status = status;
    if (typeof keyword === "string" && keyword.trim()) {
        const match = new RegExp(escapeRegex(keyword.trim()), "i");
        filter.$or = ["businessName", "industry", "website.domain", "contact.name", "contact.email"]
            .map((field) => ({ [field]: match }));
    }

    return Promise.all([
        Customer.find(filter).sort({ [sort]: order }).skip((page - 1) * limit).limit(limit),
        Customer.countDocuments(filter),
    ])
        .then(([result, total]) => {
            const totalPages = Math.ceil(total / limit);
            return REQ.list(res, result, {
                currentPage: page,
                totalPages,
                totalItems: total,
                itemsPerPage: limit,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1,
            });
        })
        .catch((error) => handleError(res, error, "Error listing customers"));
};

/**
 * PUT /:id  — partial update. Loads and saves the document so validators and the
 * domain sync hook run, and so { contact: { phone } } doesn't wipe the rest of contact.
 */
const update = (req, res) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return REQ.fail(res, 400, "Invalid customer ID");

    return Customer.findById(id)
        .then((customer) => {
            if (!customer) return REQ.fail(res, 404, "Customer not found");

            const body = req.body || {};
            EDITABLE.filter((key) => body[key] !== undefined).forEach((key) => {
                if (NESTED.includes(key) && isPlainObject(body[key])) {
                    Object.entries(body[key]).forEach(([child, value]) => customer.set(`${key}.${child}`, value));
                } else {
                    customer.set(key, body[key]);
                }
            });

            return customer.save().then((saved) => REQ.ok(res, saved, "Customer updated"));
        })
        .catch((error) => handleError(res, error, "Error updating customer"));
};

const crud = methods.crudController(Customer);

module.exports = {
    ...crud,
    getCustomers,
    addCustomer: crud.create,
    update,
};