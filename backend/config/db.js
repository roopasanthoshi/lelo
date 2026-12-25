const mongoose = require("mongoose");

// Connects the Express backend to MongoDB Atlas
const connectDB = async () => {
  try {
    // Get the MongoDB connection string from backend/.env
    const mongoUri = process.env.MONGO_URI;

    if (!mongoUri) {
      throw new Error("MONGO_URI is missing in backend/.env");
    }

    // Connect to MongoDB Atlas using Mongoose
    const connection = await mongoose.connect(mongoUri);

    console.log(`MongoDB Connected: ${connection.connection.host}`);
  } catch (error) {
    // Show a clear error message if the connection fails
    console.error(`MongoDB Connection Error: ${error.message}`);
    // Exit the app with failure code (1) so we notice immediately
    process.exit(1);
  }
};

module.exports = connectDB;
