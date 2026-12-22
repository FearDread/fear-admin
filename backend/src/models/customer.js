const mongoose = require('mongoose');

const websiteSchema = new mongoose.Schema(
    {
        url: {
            type: String,
            trim: true,
            required: [true, 'Website URL is required'],
            validate: {
                validator(value) {
                    try {
                        const parsed = new URL(value);
                        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
                    } catch {
                        return false;
                    }
                },
                message: 'Website URL must be a valid http:// or https:// URL',
            },
        },
        domain: { type: String, trim: true, lowercase: true },
        sslEnabled: { type: Boolean, default: true },
        hostingProvider: { type: String, trim: true, maxlength: 100 },
        platform: { type: String, trim: true, maxlength: 80, },
    },
    { _id: false }
);

const contactSchema = new mongoose.Schema(
    {
        name: { type: String, trim: true, required: [true, 'Primary contact name is required'], maxlength: 120, },
        role: { type: String, trim: true, maxlength: 80 },
        email: {
            type: String, trim: true, lowercase: true, required: [true, 'Primary contact email is required'],
            match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
        },
        phone: { type: String, trim: true, maxlength: 30 },
    },
    { _id: false }
);

const customerSchema = new mongoose.Schema(
    {
        businessName: { type: String, trim: true, required: [true, 'Business name is required'], maxlength: 150 },
        industry: { type: String, trim: true, maxlength: 100 },
        website: { type: websiteSchema, required: [true, 'Website details are required'] },
        contact: { type: contactSchema, required: [true, 'Primary contact details are required'] },
        address: {
            street: { type: String, trim: true, maxlength: 150 },
            city: { type: String, trim: true, maxlength: 100 },
            state: { type: String, trim: true, maxlength: 50 },
            postalCode: { type: String, trim: true, maxlength: 20 },
            country: { type: String, trim: true, default: 'US', maxlength: 2, uppercase: true },
        },
        status: {
            type: String,
            enum: {
                values: ['lead', 'onboarding', 'active', 'paused', 'churned'],
                message: 'Status must be one of: lead, onboarding, active, paused, churned',
            },
            default: 'lead',
            index: true,
        },
        notes: { type: String, trim: true, maxlength: 2000 }
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

// Keep website.domain synced with website.url (strips leading "www.")
customerSchema.pre('validate', function syncDomain() {
    if (this.website?.url) {
        try {
            const { hostname, protocol } = new URL(this.website.url);
            this.website.sslEnabled = protocol === 'https:';
            this.website.domain = hostname.toLowerCase().replace(/^www\./, '');
        } catch {
            // URL validator on website.url will report the invalid format
        }
    }
});

// Prevent duplicate customer records for the same root domain
customerSchema.index({ 'website.domain': 1 }, { unique: true, sparse: true });
customerSchema.index({ 'contact.email': 1 });

module.exports = mongoose.model('Customer', customerSchema);