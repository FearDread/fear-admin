const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: false, default: "", maxlength: 2000 },
    start: { type: Date, required: true, default: Date.now },
    end: { type: Date, required: false, default: Date.now },
    allDay: { type: Boolean, default: false },
    color: { type: String, enum: ["azure", "green", "amber", "red", "grey"], default: "azure" },
},
    { timestamps: true }
);

eventSchema.index({ start: 1 });

module.exports = mongoose.model("Events", eventSchema);