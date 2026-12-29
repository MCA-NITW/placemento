# Contributing to Placemento

We welcome contributions to Placemento! This guide will help you understand how to contribute effectively to our placement management system.

## 🤝 How to Contribute

### For Organization Members

1. **Create a feature branch** from `main`:

   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes** following our coding standards

3. **Test thoroughly** to ensure everything works as expected

4. **Submit a pull request** with a clear description of your changes

### For External Contributors

1. **Fork the repository** to your GitHub account

2. **Clone your fork** and create a feature branch:

   ```bash
   git clone https://github.com/your-username/placemento.git
   cd placemento
   git checkout -b feature/your-feature-name
   ```

3. **Make your changes** and test them

4. **Submit a pull request** from your fork to our main repository

## 📋 Development Setup

### Prerequisites

- Node.js 22 (22.22.2 or later) or 24 (24.15 or later)
- pnpm 12 (`corepack enable` picks up the version pinned in `package.json`)
- MongoDB (Docker, a local replica set or MongoDB Atlas). Not needed for `pnpm demo`
- Git for version control

### Installation Steps

1. **Clone the repository**:

   ```bash
   git clone https://github.com/MCA-NITW/placemento.git
   cd placemento
   ```

2. **Install dependencies**:

   ```bash
   pnpm install
   ```

3. **Set up environment variables**: Create `server/.env`; the [README](README.md#install-and-run) lists the variables

4. **Start development servers**:

   ```bash
   pnpm dev
   ```

To try the app without a database or a `.env` file, skip step 3 and run `pnpm demo` instead.

## 🎯 Coding Standards

### General Guidelines

- **Code Formatting**: Use Prettier for consistent code formatting

  ```bash
  pnpm format
  ```

- **Commit Messages**: Write clear, descriptive commit messages

  ```
  feat: add student profile management
  fix: resolve authentication bug
  docs: update API documentation
  style: improve button hover effects
  ```

- **Documentation**: Add comments for complex logic and update README files

### Frontend Guidelines (React)

- **Component Structure**: Use functional components with hooks
- **File Naming**: Use PascalCase for components, camelCase for utilities
- **CSS**: Use the variables and classes in `client/src/index.css`, and inline styles for what one component needs
- **State Management**: Use React hooks for local state; there is no global store
- **Props**: Type component props with a TypeScript interface

Example component structure:

```tsx
interface Props {
	prop1: string;
	prop2?: number;
}

const ComponentName = ({ prop1, prop2 }: Props) => {
	// Component logic here

	return <div style={{ color: 'var(--text)' }}>{/* JSX content */}</div>;
};

export default ComponentName;
```

### Backend Guidelines (Node.js)

- **API Design**: Follow RESTful conventions
- **Error Handling**: Implement comprehensive error handling with proper status codes
- **Security**: Always validate inputs and use proper authentication
- **Database**: Use Mongoose for MongoDB operations with proper schema validation
- **Logging**: Use Winston for structured logging

Example API endpoint:

```typescript
export const methodName = async (req: Request, res: Response): Promise<void> => {
	try {
		// Validate inputs
		if (!isValidObjectId(req.params.id)) {
			res.status(400).json({ errors: ['Invalid ID'] });
			return;
		}

		// Business logic
		const result = await Model.findById(req.params.id).lean();
		if (!result) {
			res.status(404).json({ errors: ['Not found'] });
			return;
		}

		// Response
		res.status(200).json(result);
	} catch (error: any) {
		logger.error(`methodName: ${error.message}`);
		res.status(500).json({ errors: ['Internal server error'] });
	}
};
```

## 🧪 Testing Guidelines

### Frontend Testing

- **Component Testing**: Test component rendering and interactions
- **Unit Testing**: Test utility functions and hooks
- **Integration Testing**: Test API integration and data flow

### Backend Testing

- **Unit Testing**: Test individual functions and methods
- **Integration Testing**: Test API endpoints and database operations
- **Security Testing**: Test authentication and authorization

### Running Tests

```bash
# Formatting, types, server and client tests; CI runs the same and also builds the client
pnpm check

# One side only
pnpm test:client
pnpm test:server
```

## 📁 Project Structure

### Frontend Structure

```
client/src/
├── api/              # API service layer
├── components/       # Reusable React components
├── constants/        # Options for the forms
├── pages/            # Main application pages
├── types/            # Shared TypeScript types
├── utils/            # Utility functions
├── App.tsx           # Main App component and routes
├── index.css         # Global styles and variables
└── main.tsx          # Entry point
```

### Backend Structure

```
server/src/
├── controllers/      # Route controllers
├── middleware/       # Custom middleware
├── models/           # MongoDB data models
├── routes/           # API route definitions
├── seed/             # Demo data
├── types/            # Shared TypeScript types
├── utils/            # Backend utilities
├── app.ts            # Express app: middleware and routes
└── index.ts          # Server entry point
```

## 🔍 Code Review Process

### Before Submitting a PR

1. **Self Review**: Review your own code for obvious issues
2. **Testing**: Ensure `pnpm check` passes and functionality works
3. **Documentation**: Update relevant documentation
4. **Formatting**: Run prettier to format code consistently

### PR Requirements

- **Clear Title**: Descriptive title explaining the change
- **Detailed Description**: Explain what was changed and why
- **Screenshots**: Include screenshots for UI changes
- **Testing**: Describe how the changes were tested
- **Breaking Changes**: Highlight any breaking changes

### Review Guidelines

- Be constructive and respectful in feedback
- Focus on code quality, performance, and maintainability
- Suggest improvements rather than just pointing out problems
- Test the changes locally when possible

## 🐛 Bug Reports

When reporting bugs, please include:

1. **Clear Description**: What happened vs. what was expected
2. **Steps to Reproduce**: Detailed steps to recreate the issue
3. **Environment**: Browser, OS, Node.js version, etc.
4. **Screenshots**: Visual evidence of the problem
5. **Error Messages**: Any console errors or logs

## ✨ Feature Requests

For new features, please provide:

1. **Use Case**: Why is this feature needed?
2. **Description**: Detailed explanation of the feature
3. **Mockups**: Visual representation if applicable
4. **Implementation Ideas**: Technical approach if you have suggestions

## 📚 Resources

### Learning Resources

- [React Documentation](https://react.dev/learn)
- [Node.js Best Practices](https://github.com/goldbergyoni/nodebestpractices)
- [MongoDB University](https://university.mongodb.com/)

### Development Tools

- [Visual Studio Code](https://code.visualstudio.com/) - Recommended IDE
- [Postman](https://www.postman.com/) - API testing
- [MongoDB Compass](https://www.mongodb.com/products/compass) - Database GUI

## 🎉 Recognition

Contributors will be recognized in:

- Project README.md
- Release notes for significant contributions
- GitHub contributor list
- Project documentation

## 📞 Getting Help

If you need help:

- **GitHub Issues**: For bugs, feature requests and questions
- **Code Review**: For feedback on your contributions

## 📄 License

By contributing to Placemento, you agree that your contributions will be licensed under the GPL-3.0 License.

---

**Thank you for contributing to Placemento! 🚀**

### Made with ❤️ by MCA Students of NIT Warangal
