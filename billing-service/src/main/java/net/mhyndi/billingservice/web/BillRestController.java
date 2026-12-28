package net.mhyndi.billingservice.web;

import net.mhyndi.billingservice.entities.Bill;
import net.mhyndi.billingservice.service.BillingService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
public class BillRestController {

    private final BillingService billingService;

    public BillRestController(BillingService billingService) {
        this.billingService = billingService;
    }

    @GetMapping("/bills")
    public List<Bill> getAllBills() {
        return billingService.getAllBills();
    }

    @GetMapping("/bills/{id}")
    public Bill getBillById(@PathVariable Long id) {
        return billingService.getBillById(id);
    }

    @GetMapping("/bills/customer/{customerId}")
    public List<Bill> getBillsByCustomerId(@PathVariable Long customerId) {
        return billingService.getBillsByCustomerId(customerId);
    }

    @PostMapping("/bills")
    @ResponseStatus(HttpStatus.CREATED)
    public Bill createBill(@RequestBody CreateBillRequest request) {
        return billingService.createBill(
                request.customerId(),
                request.productId(),
                request.quantity()
        );
    }
}
