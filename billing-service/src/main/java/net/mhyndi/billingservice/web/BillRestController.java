package net.mhyndi.billingservice.web;

import net.mhyndi.billingservice.entities.Bill;
import net.mhyndi.billingservice.feign.CustomerServiceRestClient;
import net.mhyndi.billingservice.feign.InventoryServiceRestClient;
import net.mhyndi.billingservice.repository.BillRepository;
import net.mhyndi.billingservice.repository.ProductItemRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class BillRestController {

    private final BillRepository billRepository;
    private final ProductItemRepository productItemRepository;
    private final CustomerServiceRestClient customerServiceRestClient;
    private final InventoryServiceRestClient inventoryServiceRestClient;

    public BillRestController(
            BillRepository billRepository,
            ProductItemRepository productItemRepository,
            CustomerServiceRestClient customerServiceRestClient,
            InventoryServiceRestClient inventoryServiceRestClient) {
        this.billRepository = billRepository;
        this.productItemRepository = productItemRepository;
        this.customerServiceRestClient = customerServiceRestClient;
        this.inventoryServiceRestClient = inventoryServiceRestClient;
    }

    @GetMapping("/bills/{id}")
    public Bill getBillById(@PathVariable Long id) {
        Bill bill = billRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Bill not found with id: " + id));
        bill.setCustomer(customerServiceRestClient.findCustomerById(bill.getCustomerId()));
        bill.getProductItems().forEach(productItem ->
                productItem.setProduct(inventoryServiceRestClient.getProduct(productItem.getProductId()))
        );
        return bill;
    }
}
