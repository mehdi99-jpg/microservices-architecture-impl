package net.mhyndi.inventoryservice.service;

import net.mhyndi.inventoryservice.entities.Product;
import net.mhyndi.inventoryservice.repository.ProductRepository;
import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ProductService {
    private final ProductRepository productRepository;

    public ProductService(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @McpTool(description = "Get all products in inventory")
    public List<Product> getAllProducts() {
        return productRepository.findAll();
    }

    @McpTool(description = "Find a product by id")
    public Product findProductById(@McpToolParam(description = "The product id") Long id) {
        return productRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Product not found with id: " + id));
    }

    @McpTool(description = "Search products whose name contains the given keyword (case-insensitive)")
    public List<Product> searchProductsByName(
            @McpToolParam(description = "The product name keyword to search for") String keyword) {
        return productRepository.findByNameContainsIgnoreCase(keyword);
    }

    @McpTool(description = "Save a new product in inventory")
    public Product saveProduct(
            @McpToolParam(description = "The product to save (provide name, price, and quantity only; id is auto-generated)") Product product) {
        product.setId(null);
        return productRepository.save(product);
    }
}
