package net.mhyndi.billingservice.service;

import net.mhyndi.billingservice.entities.Bill;
import net.mhyndi.billingservice.entities.ProductItem;
import net.mhyndi.billingservice.feign.CustomerServiceRestClient;
import net.mhyndi.billingservice.feign.InventoryServiceRestClient;
import net.mhyndi.billingservice.model.Customer;
import net.mhyndi.billingservice.model.Product;
import net.mhyndi.billingservice.repository.BillRepository;
import net.mhyndi.billingservice.repository.ProductItemRepository;
import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Date;
import java.util.List;

@Service
@Transactional
public class BillingService {

    private final BillRepository billRepository;
    private final ProductItemRepository productItemRepository;
    private final CustomerServiceRestClient customerServiceRestClient;
    private final InventoryServiceRestClient inventoryServiceRestClient;

    public BillingService(
            BillRepository billRepository,
            ProductItemRepository productItemRepository,
            CustomerServiceRestClient customerServiceRestClient,
            InventoryServiceRestClient inventoryServiceRestClient) {
        this.billRepository = billRepository;
        this.productItemRepository = productItemRepository;
        this.customerServiceRestClient = customerServiceRestClient;
        this.inventoryServiceRestClient = inventoryServiceRestClient;
    }

    @McpTool(description = "Get all bills/invoices enriched with their customer and product details")
    public List<Bill> getAllBills() {
        return billRepository.findAll().stream()
                .map(this::enrichBill)
                .toList();
    }

    @McpTool(description = "Get a specific bill/invoice by id along with its customer and product items")
    public Bill getBillById(@McpToolParam(description = "The bill id") Long id) {
        Bill bill = billRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Bill not found with id: " + id));
        return enrichBill(bill);
    }

    @McpTool(description = "Get all bills/invoices belonging to a specific customer by customerId")
    public List<Bill> getBillsByCustomerId(
            @McpToolParam(description = "The customer id whose bills to retrieve") Long customerId) {
        return billRepository.findByCustomerId(customerId).stream()
                .map(this::enrichBill)
                .toList();
    }

    @McpTool(description = "Create and save a new bill/invoice for an existing customer with a product item")
    public Bill createBill(
            @McpToolParam(description = "The existing customer id") Long customerId,
            @McpToolParam(description = "The existing product id") Long productId,
            @McpToolParam(description = "The quantity of the product to bill (must be > 0)") int quantity) {
        if (quantity <= 0) {
            throw new RuntimeException("Quantity must be greater than 0");
        }
        Customer customer = customerServiceRestClient.findCustomerById(customerId);
        if (customer == null || "Default Customer".equals(customer.getName())) {
            throw new RuntimeException("Customer not found or customer-service unavailable for id: " + customerId);
        }
        Product product = inventoryServiceRestClient.getProduct(productId);
        if (product == null || "Default Product".equals(product.getName())) {
            throw new RuntimeException("Product not found or inventory-service unavailable for id: " + productId);
        }

        Bill bill = Bill.builder()
                .billingDate(new Date())
                .customerId(customerId)
                .build();
        Bill savedBill = billRepository.save(bill);

        double unitPrice = Math.round(product.getPrice() * 100.0) / 100.0;
        ProductItem item = ProductItem.builder()
                .bill(savedBill)
                .productId(productId)
                .quantity(quantity)
                .price(unitPrice)
                .product(product)
                .build();
        ProductItem savedItem = productItemRepository.save(item);

        savedBill.setCustomer(customer);
        savedBill.setProductItems(List.of(savedItem));
        return savedBill;
    }

    private Bill enrichBill(Bill bill) {
        bill.setCustomer(customerServiceRestClient.findCustomerById(bill.getCustomerId()));
        List<ProductItem> items = productItemRepository.findByBillId(bill.getId());
        items.forEach(item -> item.setProduct(inventoryServiceRestClient.getProduct(item.getProductId())));
        bill.setProductItems(items);
        return bill;
    }
}
